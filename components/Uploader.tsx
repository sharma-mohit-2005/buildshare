"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { looksLikeZip, readAppInfo, type AppInfo as ApkInfo } from "@/lib/apk";
import { ACCEPTED_EXTENSIONS, PLATFORMS, PROVISION_LABEL, platformOf } from "@/lib/platform";
import {
  DEFAULT_EXPIRY_DAYS,
  EXPIRY_OPTIONS,
  MAX_CHANGELOG_LENGTH,
  MAX_FILE_SIZE,
  UPLOAD_CONCURRENCY,
  formatBytes,
} from "@/lib/limits";
import { uploadParts } from "@/lib/multipart";
import { addMyUpload } from "@/lib/my-uploads";
import { AppIcon } from "./AppIcon";
import { CopyField } from "./CopyField";
import { QrCode } from "./QrCode";
import { AndroidIcon, AppleIcon, CheckIcon, ClockIcon, LinkIcon, ShieldIcon, UploadIcon } from "./icons";

type Phase =
  | { kind: "idle" }
  | { kind: "reading"; file: File }
  | { kind: "ready"; file: File; info: ApkInfo | null }
  | { kind: "uploading"; file: File; info: ApkInfo | null; uploaded: number; speed: number }
  | { kind: "finishing"; file: File; info: ApkInfo | null }
  | { kind: "done"; id: string; adminToken: string; appName: string; versionName: string | null }
  | { kind: "error"; message: string; file?: File; info?: ApkInfo | null };

/** 1 = choosing/uploading the file, 2 = creating the link, 3 = link ready to share. */
export type UploadStage = 1 | 2 | 3;

export function Uploader({ onStageChange }: { onStageChange?: (stage: UploadStage) => void } = {}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  useEffect(() => {
    const stage: UploadStage = phase.kind === "done" ? 3 : phase.kind === "finishing" ? 2 : 1;
    onStageChange?.(stage);
  }, [phase.kind, onStageChange]);
  const [dragging, setDragging] = useState(false);
  const [changelog, setChangelog] = useState("");
  const [expiresDays, setExpiresDays] = useState<number>(DEFAULT_EXPIRY_DAYS);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const uploadIdRef = useRef<string | null>(null);

  const busy = phase.kind === "uploading" || phase.kind === "finishing";

  // Warn before closing the tab mid-upload.
  useEffect(() => {
    if (!busy) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [busy]);

  const pickFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const platform = platformOf(file.name);
    if (!platform) {
      return setPhase({
        kind: "error",
        message: "Only .apk (Android) and .ipa (iOS) files are supported.",
      });
    }
    if (file.size > MAX_FILE_SIZE) {
      return setPhase({
        kind: "error",
        message: `${file.name} is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_SIZE)}.`,
      });
    }
    if (!(await looksLikeZip(file))) {
      return setPhase({
        kind: "error",
        message: `This file is not a valid ${platform === "ios" ? "IPA" : "APK"} (it isn't a zip archive).`,
      });
    }
    setPhase({ kind: "reading", file });
    const info = await readAppInfo(file, platform);
    setPhase({ kind: "ready", file, info });
  }, []);

  async function startUpload(file: File, info: ApkInfo | null) {
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({ kind: "uploading", file, info, uploaded: 0, speed: 0 });

    try {
      const init = await postJson<{ id: string; partSize: number; urls: string[] }>(
        "/api/uploads/init",
        { fileName: file.name, size: file.size, expiresDays },
      );
      uploadIdRef.current = init.id;

      // Speed over a sliding 4 s window.
      const samples: { t: number; bytes: number }[] = [];
      let lastRender = 0;
      const parts = await uploadParts({
        file,
        urls: init.urls,
        partSize: init.partSize,
        concurrency: UPLOAD_CONCURRENCY,
        signal: controller.signal,
        onProgress: (uploaded) => {
          const now = performance.now();
          samples.push({ t: now, bytes: uploaded });
          while (samples.length > 2 && now - samples[0].t > 4000) samples.shift();
          if (now - lastRender < 120) return;
          lastRender = now;
          const first = samples[0];
          const dt = (now - first.t) / 1000;
          const speed = dt > 0.3 ? Math.max(0, (uploaded - first.bytes) / dt) : 0;
          setPhase((p) => (p.kind === "uploading" ? { ...p, uploaded, speed } : p));
        },
      });

      setPhase({ kind: "finishing", file, info });
      const done = await postJson<{ id: string; adminToken: string }>("/api/uploads/complete", {
        id: init.id,
        parts,
        changelog,
        app: info ?? {},
      });
      uploadIdRef.current = null;

      const appName = info?.appName || file.name.replace(/\.(apk|ipa)$/i, "");
      addMyUpload({
        id: done.id,
        adminToken: done.adminToken,
        appName,
        versionName: info?.versionName ?? null,
        createdAt: new Date().toISOString(),
      });
      setPhase({ kind: "done", id: done.id, adminToken: done.adminToken, appName, versionName: info?.versionName ?? null });
    } catch (err) {
      const cancelled = err instanceof DOMException && err.name === "AbortError";
      if (uploadIdRef.current) {
        fetch(`/api/uploads/complete?id=${uploadIdRef.current}`, { method: "DELETE" }).catch(() => {});
        uploadIdRef.current = null;
      }
      if (cancelled) setPhase({ kind: "ready", file, info });
      else setPhase({ kind: "error", message: (err as Error).message || "Upload failed.", file, info });
    }
  }

  function reset() {
    setPhase({ kind: "idle" });
    setChangelog("");
    setExpiresDays(DEFAULT_EXPIRY_DAYS);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="relative rounded-[28px] border border-line bg-surface p-3 shadow-[0_30px_60px_-30px_rgb(20_19_30/0.35)] sm:p-4">
      <span className="beam" aria-hidden="true" />
      <span className="beam beam-slow" aria-hidden="true" />
      <input
        ref={inputRef}
        type="file"
        accept={`${ACCEPTED_EXTENSIONS},application/vnd.android.package-archive`}
        className="hidden"
        onChange={(e) => pickFile(e.target.files?.[0])}
      />

      {phase.kind === "idle" && (
        <div
          role="button"
          tabIndex={0}
          data-active={dragging}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          className={`group dropzone-border relative isolate flex cursor-pointer flex-col items-center justify-center overflow-hidden px-6 py-14 text-center transition sm:py-16 ${
            dragging ? "bg-accent-soft" : "hover:bg-surface-2/60"
          }`}
        >
          <span className="dots-bg pointer-events-none absolute inset-2 -z-10 rounded-[18px] [mask-image:radial-gradient(70%_70%_at_50%_50%,black,transparent)]" aria-hidden="true" />
          <span className="flex items-center gap-3">
            <span className="grid h-16 w-16 -rotate-6 place-items-center rounded-2xl bg-ink text-cream shadow-[0_10px_24px_-10px_rgb(20_19_30/0.6)] transition group-hover:-translate-y-1 group-hover:-rotate-12">
              <AndroidIcon className="h-8 w-8" />
            </span>
            <span className="grid h-16 w-16 rotate-6 place-items-center rounded-2xl border border-line bg-surface text-ink shadow-[0_10px_24px_-12px_rgb(20_19_30/0.45)] transition group-hover:-translate-y-1 group-hover:rotate-12">
              <AppleIcon className="h-8 w-8" />
            </span>
          </span>
          <p className="mt-5 text-lg font-semibold">
            Drag and drop your <span className="font-mono text-accent">.apk</span> or{" "}
            <span className="font-mono text-accent">.ipa</span> here
          </p>
          <p className="mt-1.5 text-sm text-muted">
            Android or iOS · or click to browse · up to {formatBytes(MAX_FILE_SIZE)}
          </p>
          <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">
            <UploadIcon className="h-4 w-4" /> Browse build file
          </span>
        </div>
      )}

      {phase.kind === "reading" && (
        <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
          <span className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
          <p className="mt-4 font-medium">Reading app details…</p>
          <p className="mt-1 text-sm text-muted">{phase.file.name}</p>
        </div>
      )}

      {(phase.kind === "ready" || phase.kind === "uploading" || phase.kind === "finishing") && (
        <div className="p-2 sm:p-3">
          <FileSummary file={phase.file} info={phase.info} />

          {phase.kind === "ready" && (
            <>
              <label className="mt-5 block">
                <span className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
                  What changed in this build?
                  <span className="text-xs font-normal text-faint">optional</span>
                </span>
                <textarea
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  maxLength={MAX_CHANGELOG_LENGTH}
                  rows={4}
                  placeholder={"Fixed login crash on startup\nNew onboarding screens\nPoints to staging API"}
                  className="w-full resize-y rounded-xl border border-line bg-bg px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-faint focus:border-accent/60"
                />
              </label>

              <div className="mt-4">
                <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                  <ClockIcon /> Link expires after
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {EXPIRY_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExpiresDays(d)}
                      className={`rounded-full border px-2 py-2.5 text-sm font-semibold transition ${
                        expiresDays === d
                          ? "border-ink bg-ink text-cream"
                          : "border-line bg-surface text-muted hover:border-line-strong hover:text-text"
                      }`}
                    >
                      {d} {d === 1 ? "day" : "days"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-full border border-line px-4 py-3 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-text"
                >
                  Choose another file
                </button>
                <button
                  type="button"
                  onClick={() => startUpload(phase.file, phase.info)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition hover:bg-accent-strong"
                >
                  <UploadIcon className="h-4 w-4" /> Upload and get link
                </button>
              </div>
            </>
          )}

          {phase.kind === "uploading" && (
            <Progress
              uploaded={phase.uploaded}
              total={phase.file.size}
              speed={phase.speed}
              onCancel={() => abortRef.current?.abort()}
            />
          )}

          {phase.kind === "finishing" && (
            <div className="mt-6 flex items-center gap-3 rounded-xl border border-line bg-bg px-4 py-4 text-sm">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
              Checking the file and creating your link…
            </div>
          )}
        </div>
      )}

      {phase.kind === "done" && <Result {...phase} onAnother={reset} />}

      {phase.kind === "error" && (
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-danger-soft text-2xl text-danger">!</span>
          <p className="mt-4 font-semibold">That didn&apos;t work</p>
          <p className="mt-1.5 max-w-md text-sm text-muted">{phase.message}</p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="rounded-full border border-line px-4 py-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text"
            >
              Start over
            </button>
            {phase.file && (
              <button
                type="button"
                onClick={() => startUpload(phase.file!, phase.info ?? null)}
                className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-strong"
              >
                Retry upload
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FileSummary({ file, info }: { file: File; info: ApkInfo | null }) {
  const platform = platformOf(file.name) ?? "android";
  const p = PLATFORMS[platform];
  const name = info?.appName || file.name.replace(/\.(apk|ipa)$/i, "");
  const provision = info?.provision;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-bg p-4">
      <AppIcon src={info?.iconDataUrl ?? null} name={name} size={56} platform={platform} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-base font-semibold">{name}</span>
          {info?.versionName && (
            <span className="rounded-full bg-lav px-2.5 py-0.5 font-mono text-xs font-semibold text-lav-ink">
              v{info.versionName}
              {info.versionCode ? ` (${info.versionCode})` : ""}
            </span>
          )}
          <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-sand-ink">{p.label}</span>
          {provision && (
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-mint-ink">
              {PROVISION_LABEL[provision.type]}
              {provision.devices !== null ? ` · ${provision.devices} devices` : ""}
            </span>
          )}
        </div>
        <div className="mt-1 truncate font-mono text-xs text-muted">
          {info?.packageName ?? file.name}
        </div>
        <div className="mt-1 text-xs text-faint">
          {formatBytes(file.size)}
          {info?.minSdk ? ` · ${p.minOsLabel.toLowerCase()} ${info.minSdk}` : ""}
          {!info && " · couldn't read app details, the file name will be used"}
        </div>
      </div>
    </div>
  );
}

function Progress({
  uploaded,
  total,
  speed,
  onCancel,
}: {
  uploaded: number;
  total: number;
  speed: number;
  onCancel: () => void;
}) {
  const pct = Math.min(100, (uploaded / total) * 100);
  const eta = speed > 0 ? (total - uploaded) / speed : null;
  return (
    <div className="mt-6">
      <div className="flex items-end justify-between">
        <span className="text-3xl font-semibold tabular-nums">{pct.toFixed(0)}%</span>
        <span className="text-sm text-muted tabular-nums">
          {formatBytes(uploaded)} / {formatBytes(total)}
        </span>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-bg ring-1 ring-line">
        <div
          className="progress-stripes h-full rounded-full bg-accent transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-3 flex items-center justify-between text-sm text-muted">
        <span className="tabular-nums">
          {speed > 0 ? `${formatBytes(speed)}/s` : "Starting…"}
          {eta !== null && ` · ${formatEta(eta)} left`}
        </span>
        <button type="button" onClick={onCancel} className="font-medium text-danger hover:underline">
          Cancel
        </button>
      </div>
      <p className="mt-4 text-xs text-faint">Keep this tab open until the upload finishes.</p>
    </div>
  );
}

function Result({
  id,
  adminToken,
  appName,
  versionName,
  onAnother,
}: {
  id: string;
  adminToken: string;
  appName: string;
  versionName: string | null;
  onAnother: () => void;
}) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const installUrl = `${origin}/b/${id}`;
  const adminUrl = `${installUrl}?admin=${adminToken}`;

  return (
    <div className="p-3 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-ink">
          <CheckIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="font-semibold">Your build is live</p>
          <p className="text-sm text-muted">
            {appName}
            {versionName ? ` v${versionName}` : ""} is ready to share with QA.
          </p>
        </div>
      </div>

      {origin && (
        <>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {/* Left half: what goes to QA. */}
            <section className="flex flex-col rounded-3xl border border-line bg-bg p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-white">
                  <LinkIcon className="h-4 w-4" />
                </span>
                Share build
              </h3>
              <p className="mt-1 text-xs text-muted">Send this link to QA.</p>
              <div className="mt-3">
                <CopyField value={installUrl} />
              </div>
              <div className="mt-4 flex flex-1 items-center gap-3">
                <QrCode value={installUrl} size={96} />
                <span className="text-xs leading-relaxed text-muted">
                  Scan on the test phone to open the install page.
                </span>
              </div>
              <Link
                href={`/b/${id}`}
                className="mt-4 rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-ink hover:bg-accent-strong"
              >
                Open install page
              </Link>
            </section>

            {/* Right half: only for the uploader. */}
            <section className="flex flex-col rounded-3xl border border-line bg-bg p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink text-cream">
                  <ShieldIcon className="h-4 w-4" />
                </span>
                Admin link
              </h3>
              <p className="mt-1 text-xs text-muted">Only for you. Don&apos;t share it.</p>
              <div className="mt-3">
                <CopyField value={adminUrl} />
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-muted">
                <li className="flex gap-2">
                  <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  Delete this build any time from the admin link.
                </li>
                <li className="flex gap-2">
                  <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  Also saved in this browser under Builds → Uploaded from this browser.
                </li>
              </ul>
              <Link
                href={`/b/${id}?admin=${adminToken}`}
                className="mt-4 rounded-full border border-line px-4 py-2.5 text-center text-sm font-semibold text-text hover:bg-surface"
              >
                Manage build
              </Link>
            </section>
          </div>
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onAnother}
              className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-text"
            >
              Upload another build
            </button>
          </div>
        </>
      )}
    </div>
  );
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  return data as T;
}

function formatEta(seconds: number): string {
  if (seconds < 60) return `${Math.ceil(seconds)} s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m < 60 ? `${m} min ${s} s` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
