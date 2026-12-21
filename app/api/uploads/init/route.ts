import { CreateMultipartUploadCommand, UploadPartCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import {
  DEFAULT_EXPIRY_DAYS,
  EXPIRY_OPTIONS,
  MAX_FILE_SIZE,
  PART_SIZE,
  STORAGE_CAP,
  formatBytes,
} from "@/lib/limits";
import { listBuilds, newId, pendingKey, safeFileName, type PendingUpload } from "@/lib/meta";
import { PLATFORMS, platformOf } from "@/lib/platform";
import { bucket, putJson, r2 } from "@/lib/r2";

export const runtime = "nodejs";

/**
 * Starts a multipart upload and returns one presigned PUT URL per part.
 * The APK/IPA goes straight from the browser to R2; it never passes through Vercel
 * (Vercel Functions reject request bodies over 4.5 MB).
 */
export const POST = withErrors(async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    fileName?: unknown;
    size?: unknown;
    expiresDays?: unknown;
  } | null;

  const fileName = typeof body?.fileName === "string" ? body.fileName : "";
  const size = typeof body?.size === "number" ? body.size : NaN;
  const expiresDays = EXPIRY_OPTIONS.includes(body?.expiresDays as never)
    ? (body!.expiresDays as number)
    : DEFAULT_EXPIRY_DAYS;

  const platform = platformOf(fileName);
  if (!platform) {
    return error("Only .apk (Android) and .ipa (iOS) files are supported.", 400);
  }
  if (!Number.isInteger(size) || size <= 0) {
    return error("Invalid file size.", 400);
  }
  if (size > MAX_FILE_SIZE) {
    return error(`File is too large. The limit is ${formatBytes(MAX_FILE_SIZE)}.`, 413);
  }

  const used = (await listBuilds()).reduce((sum, b) => sum + b.size, 0);
  if (used + size > STORAGE_CAP) {
    return error(
      `Storage is full (${formatBytes(used)} used). Try again after older builds expire, or delete one you uploaded.`,
      507,
    );
  }

  const id = newId();
  const cleanName = safeFileName(fileName);
  const apkKey = `apk/${id}/${cleanName}`;

  const { UploadId } = await r2().send(
    new CreateMultipartUploadCommand({
      Bucket: bucket(),
      Key: apkKey,
      ContentType: PLATFORMS[platform].contentType,
      ContentDisposition: `attachment; filename="${cleanName}"`,
    }),
  );
  if (!UploadId) return error("Storage did not start the upload. Try again.", 502);

  const partCount = Math.ceil(size / PART_SIZE);
  const urls = await Promise.all(
    Array.from({ length: partCount }, (_, i) =>
      getSignedUrl(
        r2(),
        new UploadPartCommand({ Bucket: bucket(), Key: apkKey, UploadId, PartNumber: i + 1 }),
        { expiresIn: 6 * 3600 },
      ),
    ),
  );

  const pending: PendingUpload = {
    id,
    uploadId: UploadId,
    apkKey,
    platform,
    fileName: cleanName,
    size,
    expiresDays,
    createdAt: new Date().toISOString(),
  };
  await putJson(pendingKey(id), pending);

  return NextResponse.json({ id, partSize: PART_SIZE, urls });
});

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
