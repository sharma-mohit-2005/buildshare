import type { Metadata } from "next";
import Link from "next/link";
import { AdminPanel } from "@/components/AdminPanel";
import { AppIcon } from "@/components/AppIcon";
import { CopyField } from "@/components/CopyField";
import { QrCode } from "@/components/QrCode";
import { AppleIcon, ChevronIcon, ClockIcon, DownloadIcon } from "@/components/icons";
import { baseUrl } from "@/lib/base-url";
import { formatBytes, formatTimeLeft, timeAgo } from "@/lib/limits";
import { getBuild, isExpired, platformOfBuild } from "@/lib/meta";
import { PLATFORMS, PROVISION_LABEL } from "@/lib/platform";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ admin?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const meta = await getBuild(id).catch(() => null);
  if (!meta) return { title: "Build not found" };
  return {
    title: `${meta.appName}${meta.versionName ? ` v${meta.versionName}` : ""}`,
    description: `Install ${meta.appName} on ${PLATFORMS[platformOfBuild(meta)].label}. ${formatBytes(meta.size)}.`,
  };
}

export default async function InstallPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { admin } = await searchParams;
  const meta = await getBuild(id);

  if (!meta || isExpired(meta)) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-muted">
          <ClockIcon className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">
          {meta ? "This build has expired" : "Build not found"}
        </h1>
        <p className="mt-2 text-muted">
          {meta
            ? "Its link is no longer active. Ask the developer to upload a fresh build."
            : "The link may be wrong, or the build was deleted."}
        </p>
        <Link
          href="/builds"
          className="mt-8 inline-block rounded-full border border-line px-4 py-2.5 text-sm font-medium hover:bg-surface-2"
        >
          See recent builds
        </Link>
      </div>
    );
  }

  const base = await baseUrl();
  const url = `${base}/b/${meta.id}`;
  const platform = platformOfBuild(meta);
  const p = PLATFORMS[platform];
  const ios = platform === "ios";
  // iOS fetches the manifest itself and only over HTTPS, so OTA install works on the live site only.
  const otaUrl = `itms-services://?action=download-manifest&url=${encodeURIComponent(`${base}/api/b/${meta.id}/manifest`)}`;
  const otaNeedsHttps = ios && !base.startsWith("https://");
  const provision = ios ? meta.provision : null;
  const details = [
    ["Version", meta.versionName ? `${meta.versionName}${meta.versionCode ? ` (${meta.versionCode})` : ""}` : "—"],
    [p.idLabel, meta.packageName ?? "—"],
    ["Size", formatBytes(meta.size)],
    [p.minOsLabel, meta.minSdk ?? "—"],
    ["Uploaded", timeAgo(meta.createdAt)],
    ["Downloads", String(meta.downloads)],
  ];

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
            <div className="flex items-start gap-4">
              <AppIcon src={meta.iconDataUrl} name={meta.appName} size={72} platform={platform} />
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-2xl font-bold tracking-tight">{meta.appName}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {meta.versionName && (
                    <span className="rounded-full bg-lav px-2.5 py-0.5 font-mono text-xs font-semibold text-lav-ink">
                      v{meta.versionName}
                    </span>
                  )}
                  <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-sand-ink">{p.label}</span>
                  {provision && (
                    <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-mint-ink">
                      {PROVISION_LABEL[provision.type]}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-sand-ink">
                    <ClockIcon className="h-3 w-3" /> {formatTimeLeft(meta.expiresAt)}
                  </span>
                </div>
              </div>
            </div>

            {ios ? (
              <>
                <a
                  href={otaUrl}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-4 text-base font-semibold text-accent-ink transition hover:bg-accent-strong"
                >
                  <AppleIcon /> Install on iPhone · {formatBytes(meta.size)}
                </a>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>Open this page in Safari on the iPhone.</span>
                  <a href={`/api/b/${meta.id}/download`} className="font-semibold text-text underline-offset-2 hover:underline">
                    Download .ipa instead
                  </a>
                </div>
                {otaNeedsHttps && (
                  <p className="mt-2 rounded-2xl bg-sand px-3 py-2 text-center text-xs text-sand-ink">
                    iPhone install needs HTTPS, so it works on the live site, not on localhost.
                  </p>
                )}
                {provision && (
                  <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line text-center">
                    <div className="bg-bg px-3 py-2.5">
                      <div className="text-xs text-faint">Profile</div>
                      <div className="text-sm font-semibold">{PROVISION_LABEL[provision.type]}</div>
                    </div>
                    <div className="bg-bg px-3 py-2.5">
                      <div className="text-xs text-faint">Devices</div>
                      <div className="text-sm font-semibold">
                        {provision.type === "enterprise" ? "Any" : (provision.devices ?? "—")}
                      </div>
                    </div>
                    <div className="bg-bg px-3 py-2.5">
                      <div className="text-xs text-faint">Profile expires</div>
                      <div className="text-sm font-semibold">
                        {provision.expiresAt ? new Date(provision.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <a
                href={`/api/b/${meta.id}/download`}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-4 text-base font-semibold text-accent-ink transition hover:bg-accent-strong"
              >
                <DownloadIcon /> Download APK · {formatBytes(meta.size)}
              </a>
            )}

            {meta.changelog && (
              <div className="mt-6">
                <h2 className="text-sm font-semibold">What&apos;s new</h2>
                <p className="mt-2 whitespace-pre-wrap rounded-2xl border border-line bg-bg p-4 text-sm leading-relaxed text-muted">
                  {meta.changelog}
                </p>
              </div>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
              {details.map(([k, v]) => (
                <div key={k} className="bg-bg px-4 py-3">
                  <dt className="text-xs text-faint">{k}</dt>
                  <dd className="mt-0.5 truncate text-sm font-medium" title={v}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>

            <details className="mt-6 rounded-2xl border border-line bg-bg">
              <summary className="flex cursor-pointer items-center justify-between px-4 py-3.5 text-sm font-medium">
                Install blocked on the phone?
                <ChevronIcon className="chevron h-4 w-4 shrink-0 text-muted transition" />
              </summary>
              {ios ? (
              <ol className="list-decimal space-y-1.5 px-4 pb-4 pl-8 text-sm leading-relaxed text-muted">
                <li>Open this page in <b>Safari</b> on the iPhone and tap <b>Install on iPhone</b>, then <b>Install</b>.</li>
                <li>
                  &quot;Unable to install&quot; usually means this iPhone&apos;s UDID isn&apos;t in the build&apos;s
                  Ad Hoc profile. Ask the developer to add your device and rebuild.
                </li>
                <li>
                  For Enterprise builds, go to <b>Settings → General → VPN &amp; Device Management</b> and trust
                  the developer before opening the app.
                </li>
                <li>On iOS 16 and later, development builds need <b>Developer Mode</b> on (Settings → Privacy &amp; Security).</li>
              </ol>
              ) : (
              <ol className="list-decimal space-y-1.5 px-4 pb-4 pl-8 text-sm leading-relaxed text-muted">
                <li>Tap Download and open the APK from the browser&apos;s downloads.</li>
                <li>
                  If Android says installs from this source aren&apos;t allowed, tap <b>Settings</b> and
                  turn on <b>Allow from this source</b> for your browser.
                </li>
                <li>
                  If it says &quot;App not installed&quot; and an older build is on the phone, it may be
                  signed with a different key. Uninstall the old one and try again.
                </li>
                <li>Play Protect may warn about an unknown app. Choose <b>Install anyway</b>.</li>
              </ol>
              )}
            </details>

            <AdminPanel id={meta.id} tokenFromUrl={admin ?? null} />
          </div>

          <aside className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface p-6 lg:self-start">
            <QrCode value={url} size={190} />
            <p className="text-center text-sm text-muted">
              On a laptop? Scan this with the test phone&apos;s camera.
            </p>
            <div className="w-full">
              <CopyField value={url} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
