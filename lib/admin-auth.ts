import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

// Super-admin login: one password from the ADMIN_PASSWORD env var.
// The session is a signed cookie "expiry.signature", so no database is needed.
// Changing ADMIN_PASSWORD signs everyone out.

export const ADMIN_COOKIE = "bs_admin";
export const SESSION_DAYS = 7;

function password(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

export function adminEnabled(): boolean {
  return password() !== null;
}

function signingKey(): Buffer {
  return createHash("sha256").update(`buildshare-admin:${password()}`).digest();
}

function sign(value: string): string {
  return createHmac("sha256", signingKey()).update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: unknown): boolean {
  const pw = password();
  return pw !== null && typeof input === "string" && safeEqual(input, pw);
}

export function createSession(): { value: string; maxAge: number } {
  const maxAge = SESSION_DAYS * 86_400;
  const expiry = String(Date.now() + maxAge * 1000);
  return { value: `${expiry}.${sign(expiry)}`, maxAge };
}

function validSession(value: string | undefined): boolean {
  if (!value || !adminEnabled()) return false;
  const [expiry, signature] = value.split(".");
  if (!expiry || !signature || !safeEqual(signature, sign(expiry))) return false;
  return Number(expiry) > Date.now();
}

/** True when the current request carries a valid admin session cookie. */
export async function isAdmin(): Promise<boolean> {
  return validSession((await cookies()).get(ADMIN_COOKIE)?.value);
}
