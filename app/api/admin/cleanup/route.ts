import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { withErrors } from "@/lib/api";
import { runCleanup } from "@/lib/cleanup";

export const runtime = "nodejs";

/** "Clean up now" button: same job as the daily cron. */
export const POST = withErrors(async function POST() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }
  return NextResponse.json(await runCleanup());
});
