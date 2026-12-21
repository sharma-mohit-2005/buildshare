import { withErrors } from "@/lib/api";
import { countDownload, signedBuildUrl } from "@/lib/download";
import { getBuild, isExpired, platformOfBuild } from "@/lib/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * iOS over-the-air install manifest. The install page links to
 * itms-services://?action=download-manifest&url=<this URL>; iOS fetches this plist
 * (HTTPS only), then downloads the IPA from the signed URL inside it.
 */
export const GET = withErrors(async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = await getBuild(id);
  if (!meta || isExpired(meta) || platformOfBuild(meta) !== "ios") {
    return new Response("Not found", { status: 404 });
  }

  const ipaUrl = await signedBuildUrl(meta, 6 * 3600);
  await countDownload(meta);

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>items</key>
  <array>
    <dict>
      <key>assets</key>
      <array>
        <dict>
          <key>kind</key><string>software-package</string>
          <key>url</key><string>${xml(ipaUrl)}</string>
        </dict>
      </array>
      <key>metadata</key>
      <dict>
        <key>bundle-identifier</key><string>${xml(meta.packageName ?? "")}</string>
        <key>bundle-version</key><string>${xml(meta.versionName ?? "1.0")}</string>
        <key>kind</key><string>software</string>
        <key>title</key><string>${xml(meta.appName)}</string>
      </dict>
    </dict>
  </array>
</dict>
</plist>
`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
});
