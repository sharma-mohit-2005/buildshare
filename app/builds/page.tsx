import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/AppIcon";
import { MyUploads } from "@/components/MyUploads";
import { ClockIcon, DownloadIcon } from "@/components/icons";
import { STORAGE_CAP, formatBytes, formatTimeLeft, timeAgo } from "@/lib/limits";
import { isExpired, listBuilds, type BuildMeta } from "@/lib/meta";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Builds" };

export default async function BuildsPage() {
  let builds: BuildMeta[] = [];
  let loadError: string | null = null;
  try {
    builds = (await listBuilds()).filter((b) => !isExpired(b));
  } catch (err) {
    console.error(err);
    loadError = (err as Error).message;
  }

  const used = builds.reduce((s, b) => s + b.size, 0);
  const pct = Math.min(100, (used / STORAGE_CAP) * 100);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Builds</h1>
          <p className="mt-1.5 text-muted">Active builds shared by the team, newest first.</p>
        </div>
        <div className="w-full rounded-2xl border border-line bg-surface p-4 sm:w-72">
          <div className="flex justify-between text-xs text-muted">
            <span>Storage</span>
            <span className="tabular-nums">
              {formatBytes(used)} / {formatBytes(STORAGE_CAP)}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg ring-1 ring-line">
            <div
              className={`h-full rounded-full ${pct > 85 ? "bg-warn" : "bg-accent"}`}
              style={{ width: `${Math.max(pct, used > 0 ? 2 : 0)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-10">
        <MyUploads liveIds={builds.map((b) => b.id)} />

        {loadError ? (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-5 text-sm">
            <p className="font-semibold">Couldn&apos;t load builds from storage.</p>
            <p className="mt-1 font-mono text-xs text-muted">{loadError}</p>
          </div>
        ) : builds.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong px-6 py-16 text-center">
            <p className="font-semibold">No active builds</p>
            <p className="mt-1 text-sm text-muted">Upload an APK and it will show up here.</p>
            <Link
              href="/#upload"
              className="mt-6 inline-block rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink"
            >
              Upload APK
            </Link>
          </div>
        ) : (
          <ul className="grid gap-3">
            {builds.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/b/${b.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-line-strong hover:bg-surface-2"
                >
                  <AppIcon src={b.iconDataUrl} name={b.appName} size={48} platform={b.platform ?? "android"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{b.appName}</span>
                      {b.versionName && (
                        <span className="rounded-full bg-lav px-2.5 py-0.5 font-mono text-xs font-semibold text-lav-ink">
                          v{b.versionName}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      {b.changelog ? b.changelog.split("\n")[0] : (b.packageName ?? b.fileName)}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-faint sm:hidden">
                      <span>{formatBytes(b.size)}</span>
                      <span>{timeAgo(b.createdAt)}</span>
                      <span>{b.downloads} downloads</span>
                    </p>
                  </div>
                  <div className="hidden shrink-0 text-right text-xs text-muted sm:block">
                    <div>
                      {formatBytes(b.size)} · {timeAgo(b.createdAt)}
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-3">
                      <span className="inline-flex items-center gap-1">
                        <DownloadIcon className="h-3.5 w-3.5" /> {b.downloads}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="h-3.5 w-3.5" /> {formatTimeLeft(b.expiresAt)}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
