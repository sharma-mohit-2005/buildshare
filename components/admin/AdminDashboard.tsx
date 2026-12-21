"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { STORAGE_CAP, formatBytes, formatTimeLeft, timeAgo } from "@/lib/limits";
import type { PublicBuild } from "@/lib/meta";
import { AppIcon } from "../AppIcon";
import { ClockIcon, DownloadIcon, TrashIcon } from "../icons";

type Filter = "all" | "active" | "expired";

export function AdminDashboard({ builds }: { builds: PublicBuild[] }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const isExpired = (b: PublicBuild) => new Date(b.expiresAt).getTime() <= now;
  const used = builds.reduce((s, b) => s + b.size, 0);
  const expiredCount = builds.filter(isExpired).length;
  const downloads = builds.reduce((s, b) => s + b.downloads, 0);
  const pct = Math.min(100, (used / STORAGE_CAP) * 100);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return builds.filter((b) => {
      const expired = new Date(b.expiresAt).getTime() <= now;
      if (filter === "active" && expired) return false;
      if (filter === "expired" && !expired) return false;
      if (!q) return true;
      return [b.appName, b.versionName, b.packageName, b.fileName, b.changelog]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [builds, filter, query, now]);

  async function call(url: string, init: RequestInit, okText: string) {
    const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      router.refresh();
      return;
    }
    if (!res.ok) {
      setNotice({ kind: "error", text: data.error || "Something went wrong." });
    } else {
      setNotice({ kind: "ok", text: okText.replace("{n}", String(data.deletedBuilds ?? "")) });
      router.refresh();
    }
  }

  async function remove(b: PublicBuild) {
    setBusyId(b.id);
    await call(`/api/admin/builds/${b.id}`, { method: "DELETE" }, `Deleted ${b.appName}.`);
    setBusyId(null);
    setConfirmId(null);
  }

  async function extend(b: PublicBuild) {
    setBusyId(b.id);
    await call(
      `/api/admin/builds/${b.id}`,
      { method: "PATCH", body: JSON.stringify({ extendDays: 7 }) },
      `${b.appName} now expires 7 days later.`,
    );
    setBusyId(null);
  }

  async function cleanup() {
    setBusyId("cleanup");
    await call("/api/admin/cleanup", { method: "POST" }, "Cleanup done: {n} expired build(s) removed.");
    setBusyId(null);
  }

  async function logout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.refresh();
  }

  const stats = [
    { label: "Builds", value: String(builds.length), chip: "bg-lav text-lav-ink" },
    { label: "Storage used", value: formatBytes(used), chip: "bg-sand text-sand-ink" },
    { label: "Downloads", value: String(downloads), chip: "bg-mint text-mint-ink" },
    { label: "Expired, not cleaned", value: String(expiredCount), chip: "bg-accent-soft text-accent" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-cream">Super admin</span>
          <h1 className="mt-3 text-4xl font-bold">Admin</h1>
          <p className="mt-1.5 text-muted">Every build on BuildShare, including expired ones.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={cleanup}
            disabled={busyId === "cleanup" || expiredCount === 0}
            className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-strong disabled:opacity-50"
          >
            {busyId === "cleanup" ? "Cleaning…" : "Clean up expired now"}
          </button>
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-muted hover:bg-surface hover:text-text"
          >
            Log out
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-line bg-surface p-5">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.chip}`}>{s.label}</span>
            <div className="mt-3 font-display text-3xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-3xl border border-line bg-surface p-5">
        <div className="flex justify-between text-sm">
          <span className="font-semibold">Storage</span>
          <span className="tabular-nums text-muted">
            {formatBytes(used)} of {formatBytes(STORAGE_CAP)} · {pct.toFixed(1)}%
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-bg">
          <div
            className={`h-full rounded-full ${pct > 85 ? "bg-warn" : "bg-accent"}`}
            style={{ width: `${Math.max(pct, used > 0 ? 1.5 : 0)}%` }}
          />
        </div>
      </div>

      {notice && (
        <div
          className={`mt-4 rounded-2xl px-4 py-3 text-sm font-medium ${
            notice.kind === "ok" ? "bg-mint text-mint-ink" : "bg-danger-soft text-danger"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          {(["all", "active", "expired"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${
                filter === f ? "bg-ink text-cream" : "border border-line text-muted hover:bg-surface"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, version, package…"
          className="w-full rounded-full border border-line bg-surface px-4 py-2.5 text-sm outline-none placeholder:text-faint focus:border-accent/60 sm:w-72"
        />
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-line-strong px-6 py-14 text-center text-muted">
          {builds.length === 0 ? "No builds uploaded yet." : "No builds match this filter."}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {shown.map((b) => {
            const expired = isExpired(b);
            const busy = busyId === b.id;
            return (
              <li
                key={b.id}
                className={`rounded-3xl border bg-surface p-4 sm:p-5 ${expired ? "border-dashed border-line-strong opacity-75" : "border-line"}`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <AppIcon src={b.iconDataUrl} name={b.appName} size={52} platform={b.platform ?? "android"} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/b/${b.id}`} className="truncate font-semibold hover:underline">
                          {b.appName}
                        </Link>
                        {b.versionName && (
                          <span className="rounded-full bg-lav px-2.5 py-0.5 font-mono text-xs font-semibold text-lav-ink">
                            v{b.versionName}
                            {b.versionCode ? ` (${b.versionCode})` : ""}
                          </span>
                        )}
                        <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-sand-ink">
                          {b.platform === "ios" ? "iOS" : "Android"}
                        </span>
                        {expired && (
                          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                            Expired
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-xs text-muted">
                        {b.packageName ?? b.fileName} · {b.id}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-faint">
                        <span>{formatBytes(b.size)}</span>
                        <span>uploaded {timeAgo(b.createdAt, now)}</span>
                        <span className="inline-flex items-center gap-1">
                          <DownloadIcon className="h-3 w-3" /> {b.downloads}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="h-3 w-3" /> {formatTimeLeft(b.expiresAt, now)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:shrink-0">
                    <Link
                      href={`/b/${b.id}`}
                      className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-muted hover:bg-bg hover:text-text"
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => extend(b)}
                      className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-muted hover:bg-bg hover:text-text disabled:opacity-50"
                    >
                      +7 days
                    </button>
                    {confirmId === b.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-muted"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(b)}
                          className="rounded-full bg-danger px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {busy ? "Deleting…" : "Yes, delete"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-danger/40 px-3.5 py-2 text-sm font-semibold text-danger hover:bg-danger-soft"
                      >
                        <TrashIcon /> Delete
                      </button>
                    )}
                  </div>
                </div>
                {b.changelog && (
                  <div className="mt-3 rounded-2xl bg-bg px-4 py-2.5 text-sm text-muted">
                    <p className="line-clamp-2 whitespace-pre-wrap">{b.changelog}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
