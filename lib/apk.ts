// Reads app name, version, package and icon from an APK inside the browser.
// Only the manifest, resources.arsc and icon entries are read, not the whole file.

export type ApkInfo = {
  appName: string | null;
  packageName: string | null;
  versionName: string | null;
  versionCode: string | null;
  minSdk: string | null;
  iconDataUrl: string | null;
};

type RawApk = {
  package?: unknown;
  versionName?: unknown;
  versionCode?: unknown;
  usesSdk?: { minSdkVersion?: unknown };
  application?: { label?: unknown };
  icon?: unknown;
};

function first(value: unknown): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === undefined || v === null || v === "") return null;
  return String(v);
}

export async function readApkInfo(file: File, timeoutMs = 20_000): Promise<ApkInfo | null> {
  try {
    const { default: ApkParser } = (await import("app-info-parser/src/apk")) as {
      default: new (f: File) => { parse(): Promise<RawApk> };
    };
    const raw = await Promise.race([
      new ApkParser(file).parse(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs)),
    ]);
    const icon = typeof raw.icon === "string" ? raw.icon : null;
    return {
      appName: first(raw.application?.label),
      packageName: first(raw.package),
      versionName: first(raw.versionName),
      versionCode: first(raw.versionCode),
      minSdk: first(raw.usesSdk?.minSdkVersion),
      iconDataUrl: icon && icon.startsWith("data:image/") ? icon : null,
    };
  } catch (err) {
    console.warn("Could not read APK details", err);
    return null;
  }
}

/** Cheap check before parsing: APKs are zip files starting with "PK\x03\x04". */
export async function looksLikeZip(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}
