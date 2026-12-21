// Android (.apk) and iOS (.ipa) differences in one place. Safe to use in the browser.

export type Platform = "android" | "ios";

export const PLATFORMS: Record<
  Platform,
  { ext: string; label: string; contentType: string; minOsLabel: string; idLabel: string }
> = {
  android: {
    ext: ".apk",
    label: "Android",
    contentType: "application/vnd.android.package-archive",
    minOsLabel: "Min SDK",
    idLabel: "Package",
  },
  ios: {
    ext: ".ipa",
    label: "iOS",
    contentType: "application/octet-stream",
    minOsLabel: "Min iOS",
    idLabel: "Bundle ID",
  },
};

export const ACCEPTED_EXTENSIONS = ".apk,.ipa";

export function platformOf(fileName: string): Platform | null {
  if (/\.apk$/i.test(fileName)) return "android";
  if (/\.ipa$/i.test(fileName)) return "ios";
  return null;
}

/** iOS provisioning profile summary, shown so QA knows whether their device can install. */
export type Provision = {
  type: "ad-hoc" | "enterprise" | "development" | "app-store";
  devices: number | null;
  expiresAt: string | null;
  team: string | null;
};

export const PROVISION_LABEL: Record<Provision["type"], string> = {
  "ad-hoc": "Ad Hoc",
  enterprise: "Enterprise",
  development: "Development",
  "app-store": "App Store",
};
