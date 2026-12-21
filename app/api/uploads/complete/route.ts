import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import {
  MAX_CHANGELOG_LENGTH,
  MAX_FILE_SIZE,
  MAX_ICON_DATA_URL_LENGTH,
  PART_SIZE,
} from "@/lib/limits";
import {
  cleanText,
  getBuild,
  hashToken,
  isValidId,
  newAdminToken,
  pendingKey,
  saveBuild,
  type BuildMeta,
  type PendingUpload,
} from "@/lib/meta";
import { platformOf, type Provision } from "@/lib/platform";
import { bucket, deleteKey, getJson, r2 } from "@/lib/r2";

export const runtime = "nodejs";

type Body = {
  id?: unknown;
  parts?: unknown;
  changelog?: unknown;
  app?: {
    appName?: unknown;
    packageName?: unknown;
    versionName?: unknown;
    versionCode?: unknown;
    minSdk?: unknown;
    iconDataUrl?: unknown;
    provision?: unknown;
  };
};

const PROVISION_TYPES: Provision["type"][] = ["ad-hoc", "enterprise", "development", "app-store"];

/** Keeps only well-formed provisioning info sent by the browser. */
function cleanProvision(value: unknown): Provision | null {
  const p = value as Partial<Record<keyof Provision, unknown>> | null;
  if (!p || !PROVISION_TYPES.includes(p.type as Provision["type"])) return null;
  const devices = Number(p.devices);
  const expires = typeof p.expiresAt === "string" ? new Date(p.expiresAt) : null;
  return {
    type: p.type as Provision["type"],
    devices: Number.isInteger(devices) && devices >= 0 && devices < 100_000 ? devices : null,
    expiresAt: expires && !isNaN(expires.getTime()) ? expires.toISOString() : null,
    team: cleanText(p.team, 80) || null,
  };
}

/** Finishes the multipart upload, checks the file really is a zip/APK, and saves the build. */
export const POST = withErrors(async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!isValidId(id)) return error("Unknown upload.", 400);

  const pending = await getJson<PendingUpload>(pendingKey(id));
  if (!pending) {
    // Retried request after a successful completion: report it as done.
    if (await getBuild(id)) return error("This upload was already completed.", 409);
    return error("Unknown or expired upload.", 404);
  }

  const parts = parseParts(body?.parts);
  if (!parts || parts.length !== Math.ceil(pending.size / PART_SIZE)) {
    return error("Some parts of the file are missing. Please upload again.", 400);
  }

  try {
    await r2().send(
      new CompleteMultipartUploadCommand({
        Bucket: bucket(),
        Key: pending.apkKey,
        UploadId: pending.uploadId,
        MultipartUpload: { Parts: parts },
      }),
    );
  } catch (err) {
    console.error("complete multipart failed", err);
    return error("Storage could not assemble the file. Please upload again.", 502);
  }

  // Verify what actually landed in R2 rather than trusting the browser.
  const head = await r2().send(new HeadObjectCommand({ Bucket: bucket(), Key: pending.apkKey }));
  const actualSize = head.ContentLength ?? 0;
  const magic = await readFirstBytes(pending.apkKey, 4);
  const isZip = magic[0] === 0x50 && magic[1] === 0x4b && magic[2] === 0x03 && magic[3] === 0x04;

  if (actualSize > MAX_FILE_SIZE || actualSize !== pending.size || !isZip) {
    await deleteKey(pending.apkKey);
    await deleteKey(pendingKey(id));
    return error(
      isZip ? "Uploaded file size does not match." : "This file is not a valid APK or IPA.",
      400,
    );
  }

  const app = body?.app ?? {};
  const icon = typeof app.iconDataUrl === "string" ? app.iconDataUrl : "";
  const now = new Date();
  const adminToken = newAdminToken();

  const platform = pending.platform ?? platformOf(pending.fileName) ?? "android";

  const meta: BuildMeta = {
    id,
    platform,
    provision: platform === "ios" ? cleanProvision(app.provision) : null,
    appName: cleanText(app.appName, 80) || pending.fileName.replace(/\.(apk|ipa)$/i, ""),
    packageName: cleanText(app.packageName, 200) || null,
    versionName: cleanText(app.versionName, 50) || null,
    versionCode: cleanText(app.versionCode, 20) || null,
    minSdk: cleanText(app.minSdk, 10) || null,
    iconDataUrl:
      icon.startsWith("data:image/") && icon.length <= MAX_ICON_DATA_URL_LENGTH ? icon : null,
    fileName: pending.fileName,
    apkKey: pending.apkKey,
    size: actualSize,
    changelog: cleanText(body?.changelog, MAX_CHANGELOG_LENGTH),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + pending.expiresDays * 86_400_000).toISOString(),
    downloads: 0,
    adminHash: hashToken(adminToken),
  };

  await saveBuild(meta);
  await deleteKey(pendingKey(id));

  return NextResponse.json({ id, adminToken });
});

/** Cancels an in-flight upload so the partial parts don't use storage. */
export const DELETE = withErrors(async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isValidId(id)) return error("Unknown upload.", 400);
  const pending = await getJson<PendingUpload>(pendingKey(id));
  if (pending) {
    await r2()
      .send(
        new AbortMultipartUploadCommand({
          Bucket: bucket(),
          Key: pending.apkKey,
          UploadId: pending.uploadId,
        }),
      )
      .catch(() => {});
    await deleteKey(pendingKey(id));
  }
  return NextResponse.json({ ok: true });
});

function parseParts(value: unknown): { PartNumber: number; ETag: string }[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 10_000) return null;
  const parts = [];
  for (const p of value) {
    const n = (p as { PartNumber?: unknown })?.PartNumber;
    const etag = (p as { ETag?: unknown })?.ETag;
    if (!Number.isInteger(n) || typeof etag !== "string" || !etag) return null;
    parts.push({ PartNumber: n as number, ETag: etag });
  }
  return parts.sort((a, b) => a.PartNumber - b.PartNumber);
}

async function readFirstBytes(key: string, count: number): Promise<Uint8Array> {
  const res = await r2().send(
    new GetObjectCommand({ Bucket: bucket(), Key: key, Range: `bytes=0-${count - 1}` }),
  );
  return res.Body!.transformToByteArray();
}

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
