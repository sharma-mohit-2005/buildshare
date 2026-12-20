import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { withErrors } from "@/lib/api";
import { deleteBuild, getBuild, saveBuild } from "@/lib/meta";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const unauthorized = () => NextResponse.json({ error: "Please log in again." }, { status: 401 });

/** Super-admin delete: no per-build admin token needed. */
export const DELETE = withErrors(async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await params;
  const meta = await getBuild(id);
  if (meta) await deleteBuild(meta);
  return NextResponse.json({ ok: true });
});

/** Extend expiry by N days, counted from now if the build already expired. */
export const PATCH = withErrors(async function PATCH(req: Request, { params }: Ctx) {
  if (!(await isAdmin())) return unauthorized();
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { extendDays?: unknown } | null;
  const days = Number(body?.extendDays);
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    return NextResponse.json({ error: "Extend by 1 to 30 days." }, { status: 400 });
  }
  const meta = await getBuild(id);
  if (!meta) return NextResponse.json({ error: "Build not found." }, { status: 404 });
  const from = Math.max(Date.now(), new Date(meta.expiresAt).getTime());
  meta.expiresAt = new Date(from + days * 86_400_000).toISOString();
  await saveBuild(meta);
  return NextResponse.json({ ok: true, expiresAt: meta.expiresAt });
});
