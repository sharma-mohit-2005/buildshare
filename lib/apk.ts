// Reads app details from an APK or IPA inside the browser.
// Only the manifest/Info.plist, resources and icon entries are read, not the whole file.

import type { Platform, Provision } from "./platform";

export type AppInfo = {
  appName: string | null;
  packageName: string | null;
  versionName: string | null;
  versionCode: string | null;
  /** Min SDK on Android, minimum iOS version on iOS. */
  minSdk: string | null;
  iconDataUrl: string | null;
  provision: Provision | null;
};

/** @deprecated kept for older imports */
export type ApkInfo = AppInfo;

type Parser = new (f: File) => { parse(): Promise<Record<string, unknown>> };

function first(value: unknown): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === undefined || v === null || v === "") return null;
  return String(v);
}

function icon(raw: unknown): string | null {
  return typeof raw === "string" && raw.startsWith("data:image/") ? raw : null;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function readAndroid(file: File): Promise<AppInfo> {
  const { default: ApkParser } = (await import("app-info-parser/src/apk")) as { default: Parser };
  const raw = (await withTimeout(new ApkParser(file).parse(), 20_000)) as {
    package?: unknown;
    versionName?: unknown;
    versionCode?: unknown;
    usesSdk?: { minSdkVersion?: unknown };
    application?: { label?: unknown };
    icon?: unknown;
  };
  return {
    appName: first(raw.application?.label),
    packageName: first(raw.package),
    versionName: first(raw.versionName),
    versionCode: first(raw.versionCode),
    minSdk: first(raw.usesSdk?.minSdkVersion),
    iconDataUrl: icon(raw.icon),
    provision: null,
  };
}

type RawProvision = {
  ProvisionedDevices?: unknown[];
  ProvisionsAllDevices?: boolean;
  ExpirationDate?: unknown;
  TeamName?: unknown;
  Entitlements?: { "get-task-allow"?: boolean };
};

/** Works out what kind of iOS build this is from its embedded provisioning profile. */
function provisionOf(p: RawProvision | undefined): Provision | null {
  if (!p || typeof p !== "object" || Object.keys(p).length === 0) return null;
  const devices = Array.isArray(p.ProvisionedDevices) ? p.ProvisionedDevices.length : null;
  const type: Provision["type"] = p.ProvisionsAllDevices
    ? "enterprise"
    : devices === null
      ? "app-store"
      : p.Entitlements?.["get-task-allow"]
        ? "development"
        : "ad-hoc";
  const exp = p.ExpirationDate ? new Date(p.ExpirationDate as string) : null;
  return {
    type,
    devices,
    expiresAt: exp && !isNaN(exp.getTime()) ? exp.toISOString() : null,
    team: first(p.TeamName),
  };
}

async function readIos(file: File): Promise<AppInfo> {
  const { default: IpaParser } = (await import("app-info-parser/src/ipa")) as { default: Parser };
  const raw = (await withTimeout(new IpaParser(file).parse(), 20_000)) as {
    CFBundleDisplayName?: unknown;
    CFBundleName?: unknown;
    CFBundleIdentifier?: unknown;
    CFBundleShortVersionString?: unknown;
    CFBundleVersion?: unknown;
    MinimumOSVersion?: unknown;
    icon?: unknown;
    mobileProvision?: RawProvision;
  };
  return {
    appName: first(raw.CFBundleDisplayName) ?? first(raw.CFBundleName),
    packageName: first(raw.CFBundleIdentifier),
    versionName: first(raw.CFBundleShortVersionString),
    versionCode: first(raw.CFBundleVersion),
    minSdk: first(raw.MinimumOSVersion),
    iconDataUrl: icon(raw.icon),
    provision: provisionOf(raw.mobileProvision),
  };
}

export async function readAppInfo(file: File, platform: Platform): Promise<AppInfo | null> {
  try {
    return platform === "ios" ? await readIos(file) : await readAndroid(file);
  } catch (err) {
    console.warn("Could not read app details", err);
    return null;
  }
}

/** Cheap check before parsing: APKs and IPAs are zip files starting with "PK\x03\x04". */
export async function looksLikeZip(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}
