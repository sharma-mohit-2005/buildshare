import "server-only";
import { AbortMultipartUploadCommand } from "@aws-sdk/client-s3";
import { deleteBuild, isExpired, listBuilds, pendingKey, type PendingUpload } from "./meta";
import { bucket, deleteKey, getJson, listKeys, r2 } from "./r2";

/** Deletes expired builds and multipart uploads abandoned for over a day. */
export async function runCleanup(now = Date.now()) {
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

  return { deletedBuilds, abortedUploads };
}
