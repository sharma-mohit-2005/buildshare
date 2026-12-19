import { AbortMultipartUploadCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { deleteBuild, isExpired, listBuilds, pendingKey, type PendingUpload } from "@/lib/meta";
import { bucket, deleteKey, getJson, listKeys, r2 } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Runs daily (vercel.json). Vercel sends `Authorization: Bearer $CRON_SECRET`.
 * Deletes expired builds and multipart uploads abandoned for over a day.
 */
export const GET = withErrors(async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  let deletedBuilds = 0;
  let abortedUploads = 0;

  for (const meta of await listBuilds()) {
    if (isExpired(meta, now)) {
      await deleteBuild(meta);
      deletedBuilds++;
    }
  }

  for (const key of await listKeys("pending/")) {
    const pending = await getJson<PendingUpload>(key);
    if (!pending || now - new Date(pending.createdAt).getTime() > 86_400_000) {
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
      }
      await deleteKey(pending ? pendingKey(pending.id) : key);
      abortedUploads++;
    }
  }

  return NextResponse.json({ deletedBuilds, abortedUploads });
});
