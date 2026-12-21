import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { countDownload, signedBuildUrl } from "@/lib/download";
import { getBuild, isExpired } from "@/lib/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Counts the download, then redirects to a short-lived signed R2 link (APK or IPA). */
export const GET = withErrors(async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = await getBuild(id);
  if (!meta || isExpired(meta)) {
    return NextResponse.redirect(new URL(`/b/${id}`, req.url), 302);
  }
  const url = await signedBuildUrl(meta);
  await countDownload(meta);
  return NextResponse.redirect(url, 302);
});
