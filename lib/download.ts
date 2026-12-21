import "server-only";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { platformOfBuild, saveBuild, type BuildMeta } from "./meta";
import { PLATFORMS } from "./platform";
import { bucket, r2 } from "./r2";

/** "Beans Route" v4.9.76 -> "Beans-Route-v4.9.76.apk" (or .ipa). */
export function downloadName(meta: BuildMeta): string {
  const p = PLATFORMS[platformOfBuild(meta)];
  const base = [meta.appName, meta.versionName && `v${meta.versionName}`]
    .filter(Boolean)
    .join("-")
    .replace(/[^a-zA-Z0-9._-]+/g, "-");
  return `${base || "app"}${p.ext}`;
}

/** Short-lived signed R2 link to the build file. */
export function signedBuildUrl(meta: BuildMeta, expiresIn = 3600): Promise<string> {
  const p = PLATFORMS[platformOfBuild(meta)];
  return getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: meta.apkKey,
      ResponseContentType: p.contentType,
      ResponseContentDisposition: `attachment; filename="${downloadName(meta)}"`,
    }),
    { expiresIn },
  );
}

/** Read-modify-write; a rare lost increment under concurrent downloads is acceptable. */
export async function countDownload(meta: BuildMeta): Promise<void> {
  meta.downloads += 1;
  await saveBuild(meta).catch((err) => console.error("download count failed", err));
}
