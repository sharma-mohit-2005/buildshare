import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { customAlphabet } from "nanoid";
import type { Platform, Provision } from "./platform";
import { deleteKey, getJson, listKeys, putJson } from "./r2";

/**
 * Public build record, stored as meta/{id}.json in R2.
 * Field names predate iOS support: `apkKey` is the build file for either platform,
 * `packageName` is the bundle ID on iOS, `minSdk` is the minimum iOS version on iOS.
 */
export type BuildMeta = {
  id: string;
  /** Missing on builds uploaded before iOS support: those are Android. */
  platform?: Platform;
  appName: string;
  packageName: string | null;
  versionName: string | null;
  versionCode: string | null;
  minSdk: string | null;
  provision?: Provision | null;
  iconDataUrl: string | null;
  fileName: string;
  apkKey: string;
  size: number;
  changelog: string;
  createdAt: string;
  expiresAt: string;
  downloads: number;
  adminHash: string;
};

/** In-flight multipart upload, stored as pending/{id}.json until completed. */
export type PendingUpload = {
  id: string;
  uploadId: string;
  apkKey: string;
  platform: Platform;
  fileName: string;
  size: number;
  expiresDays: number;
  createdAt: string;
};

export type PublicBuild = Omit<BuildMeta, "adminHash" | "apkKey">;

export const newId = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 10);
export const newAdminToken = customAlphabet(
  "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ",
  28,
);

const ID_RE = /^[23456789abcdefghjkmnpqrstuvwxyz]{10}$/;
export const isValidId = (id: string) => ID_RE.test(id);

export const metaKey = (id: string) => `meta/${id}.json`;
export const pendingKey = (id: string) => `pending/${id}.json`;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function checkAdmin(meta: BuildMeta, token: string | null | undefined): boolean {
  if (!token) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(meta.adminHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function toPublic(meta: BuildMeta): PublicBuild {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { adminHash, apkKey, ...rest } = meta;
  return rest;
}

export const isExpired = (meta: BuildMeta, now = Date.now()) =>
  new Date(meta.expiresAt).getTime() <= now;

export async function getBuild(id: string): Promise<BuildMeta | null> {
  if (!isValidId(id)) return null;
  return getJson<BuildMeta>(metaKey(id));
}

export async function saveBuild(meta: BuildMeta): Promise<void> {
  await putJson(metaKey(meta.id), meta);
}

/** All stored builds, newest first. Fine for the few dozen builds a free bucket holds. */
export async function listBuilds(): Promise<BuildMeta[]> {
  const keys = await listKeys("meta/");
  const builds = await Promise.all(keys.map((k) => getJson<BuildMeta>(k)));
  return builds
    .filter((b): b is BuildMeta => b !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteBuild(meta: BuildMeta): Promise<void> {
  await deleteKey(meta.apkKey);
  await deleteKey(metaKey(meta.id));
}

export const platformOfBuild = (meta: Pick<BuildMeta, "platform">): Platform =>
  meta.platform ?? "android";

/** "My App 1.2 (debug).apk" -> "My-App-1.2-debug.apk"; keeps .apk or .ipa. */
export function safeFileName(name: string): string {
  const ext = /\.ipa$/i.test(name) ? ".ipa" : ".apk";
  const base = name.replace(/\.(apk|ipa)$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${(base || "app").slice(0, 80)}${ext}`;
}

/** Strips control characters and trims to a max length. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}
