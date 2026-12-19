import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { getBuild, isExpired, saveBuild } from "@/lib/meta";
import { bucket, r2 } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Counts the download, then redirects to a short-lived signed R2 link. */
export const GET = withErrors(async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = await getBuild(id);
  if (!meta || isExpired(meta)) {
    return NextResponse.redirect(new URL(`/b/${id}`, req.url), 302);
  }

  const niceName =
    [meta.appName, meta.versionName && `v${meta.versionName}`]
      .filter(Boolean)
      .join("-")
      .replace(/[^a-zA-Z0-9._-]+/g, "-") + ".apk";

  const url = await getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: meta.apkKey,
      ResponseContentType: "application/vnd.android.package-archive",
      ResponseContentDisposition: `attachment; filename="${niceName}"`,
    }),
    { expiresIn: 3600 },
  );

  // Read-modify-write; a rare lost increment under concurrent downloads is acceptable.
  meta.downloads += 1;
  await saveBuild(meta).catch((err) => console.error("download count failed", err));

  return NextResponse.redirect(url, 302);
});
