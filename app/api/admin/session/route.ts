import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminEnabled, checkPassword, createSession } from "@/lib/admin-auth";

export const runtime = "nodejs";

/** Log in with the admin password. */
export async function POST(req: Request) {
  if (!adminEnabled()) {
    return NextResponse.json({ error: "Admin is disabled. Set ADMIN_PASSWORD." }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (!checkPassword(body?.password)) {
    // Slow down password guessing.
    await new Promise((r) => setTimeout(r, 1000));
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }
  const { value, maxAge } = createSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  return res;
}

/** Log out. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
