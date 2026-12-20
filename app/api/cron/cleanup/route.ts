import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { runCleanup } from "@/lib/cleanup";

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
  return NextResponse.json(await runCleanup());
});
