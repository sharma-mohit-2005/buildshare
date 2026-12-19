import { NextResponse } from "next/server";
import { withErrors } from "@/lib/api";
import { checkAdmin, deleteBuild, getBuild } from "@/lib/meta";

export const runtime = "nodejs";

/** Deletes a build. Needs the admin token handed out at upload time. */
export const DELETE = withErrors(async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = await getBuild(id);
  if (!meta) return NextResponse.json({ ok: true });
  if (!checkAdmin(meta, req.headers.get("x-admin-token"))) {
    return NextResponse.json({ error: "Wrong admin link." }, { status: 403 });
  }
  await deleteBuild(meta);
  return NextResponse.json({ ok: true });
});
