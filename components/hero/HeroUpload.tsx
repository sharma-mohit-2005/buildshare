"use client";

import { useCallback, useEffect, useState } from "react";
import { Uploader, type UploadStage } from "../Uploader";
import {
  AndroidIcon,
  AppleIcon,
  BoltIcon,
  CheckIcon,
  ClockIcon,
  LinkIcon,
  NoteIcon,
  QrIcon,
  SendIcon,
  ShieldIcon,
  UploadIcon,
} from "../icons";

type Feature = { label: string; text: string; icon: (p: { className?: string }) => React.JSX.Element };

const LEFT: Feature[] = [
  { label: "No login", text: "Devs and QA never sign up.", icon: ShieldIcon },
  { label: "APK + IPA", text: "Android and iOS builds, one place.", icon: AppleIcon },
  { label: "Up to 500 MB", text: "Heavy debug builds fit.", icon: BoltIcon },
  { label: "1–14 day links", text: "Expired builds clean up daily.", icon: ClockIcon },
];

const RIGHT: Feature[] = [
  { label: "Auto app details", text: "Name, version, icon from the file.", icon: AndroidIcon },
  { label: "Link + QR code", text: "Scan it straight on the phone.", icon: QrIcon },
  { label: "Changelog", text: "QA knows what to test.", icon: NoteIcon },
  { label: "Auto-retry uploads", text: "Bad Wi-Fi? Failed chunks re-send.", icon: UploadIcon },
];

const ALL = [...LEFT, ...RIGHT];

const STEPS = [
  { title: "Upload", text: "Drop the build", icon: UploadIcon },
  { title: "Get link", text: "Link + QR code", icon: LinkIcon },
  { title: "Share", text: "QA installs it", icon: SendIcon },
];

export function HeroUpload() {
  const [stage, setStage] = useState<UploadStage>(1);
  const [auto, setAuto] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? auto;
  const done = stage === 3;

  // Rotate the highlighted feature, unless the visitor prefers reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAuto((i) => (i + 1) % ALL.length), 2600);
    return () => clearInterval(t);
  }, []);

  const onStageChange = useCallback((s: UploadStage) => setStage(s), []);

  return (
    <div>
      <Stepper stage={stage} />

      {/* Phones and tablets: features as chips above the card. */}
      <div className="mx-auto mt-8 flex max-w-2xl flex-wrap justify-center gap-2 lg:hidden">
        {ALL.map((f, i) => (
          <span
            key={f.label}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              i === active ? "border-accent bg-surface text-accent" : "border-line bg-surface/60 text-muted"
            }`}
          >
            <f.icon className="h-3.5 w-3.5" />
            {f.label}
          </span>
        ))}
      </div>

      {/* Once the link is ready, the result takes the full width so share + admin sit side by side. */}
      <div
        id="upload"
        className={`mt-8 scroll-mt-24 lg:mt-12 ${
          done
            ? "mx-auto max-w-4xl"
            : "lg:grid lg:grid-cols-[258px_minmax(0,1fr)_258px] lg:items-stretch xl:grid-cols-[270px_minmax(0,1fr)_270px]"
        }`}
      >
        {!done && (
          <FeatureColumn side="left" features={LEFT} offset={0} active={active} onHover={setHovered} />
        )}
        <div className="relative z-10">
          <Uploader onStageChange={onStageChange} />
        </div>
        {!done && (
          <FeatureColumn
            side="right"
            features={RIGHT}
            offset={LEFT.length}
            active={active}
            onHover={setHovered}
          />
        )}
      </div>
    </div>
  );
}

function FeatureColumn({
  side,
  features,
  offset,
  active,
  onHover,
}: {
  side: "left" | "right";
  features: Feature[];
  offset: number;
  active: number;
  onHover: (i: number | null) => void;
}) {
  return (
    <ul className="hidden flex-col justify-around py-6 lg:flex">
      {features.map((f, j) => {
        const i = offset + j;
        const on = i === active;
        // Stagger the pills so the lines read like a circuit, not a list.
        const indent = j % 2 === 1 ? (side === "left" ? "pl-5" : "pr-5") : "";
        const pill = (
          <button
            type="button"
            onMouseEnter={() => onHover(i)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(i)}
            onBlur={() => onHover(null)}
            className={`group relative w-[186px] shrink-0 rounded-2xl border px-3 py-2.5 text-left transition duration-300 ${
              on
                ? "border-accent bg-surface shadow-[0_12px_28px_-14px_rgb(235_45_16/0.55)]"
                : "border-line bg-surface/70 hover:border-line-strong"
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`grid h-7 w-7 place-items-center rounded-lg transition ${
                  on ? "bg-accent text-white" : "bg-bg text-muted"
                }`}
              >
                <f.icon className="h-4 w-4" />
              </span>
              <span className={`truncate text-sm font-semibold ${on ? "text-text" : "text-muted"}`}>
                {f.label}
              </span>
            </span>
            <span
              className={`grid transition-all duration-300 ${on ? "mt-1.5 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <span className="overflow-hidden text-xs leading-snug text-muted">{f.text}</span>
            </span>
          </button>
        );
        const line = <Connector on={on} side={side} />;
        return (
          <li key={f.label} className={`flex items-center ${indent}`}>
            {side === "left" ? (
              <>
                {pill}
                {line}
              </>
            ) : (
              <>
                {line}
                {pill}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Line from a pill to the upload card; a signal runs along it while active. */
function Connector({ on, side }: { on: boolean; side: "left" | "right" }) {
  return (
    <span className={`relative flex h-4 min-w-8 flex-1 items-center ${side === "left" ? "flex-row" : "flex-row-reverse"}`}>
      <span
        className={`relative h-[2px] flex-1 overflow-hidden rounded-full transition-colors duration-300 ${
          on ? "bg-accent/25" : "border-t-2 border-dashed border-line-strong/80"
        }`}
      >
        {on && (
          <span
            className={`absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-accent to-transparent ${
              side === "left" ? "signal" : "signal-rtl"
            }`}
          />
        )}
      </span>
      <span
        className={`h-2 w-2 shrink-0 rounded-full border-2 transition ${
          on ? "border-accent bg-accent" : "border-line-strong bg-bg"
        }`}
      />
    </span>
  );
}

function Stepper({ stage }: { stage: UploadStage }) {
  return (
    <ol className="mx-auto flex max-w-lg items-start justify-between" aria-label="Upload progress">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = n < stage;
        const current = n === stage;
        return (
          <li key={s.title} className="flex flex-1 items-start last:flex-none">
            <div className="flex w-24 flex-col items-center gap-2 text-center" aria-current={current ? "step" : undefined}>
              <span
                className={`grid h-11 w-11 place-items-center rounded-full border-2 transition duration-300 ${
                  done
                    ? "border-accent bg-accent text-white"
                    : current
                      ? "pulse-ring border-accent bg-accent text-white"
                      : "border-line-strong bg-surface text-muted"
                }`}
              >
                {done ? <CheckIcon className="h-5 w-5" /> : <s.icon className="h-[18px] w-[18px]" />}
              </span>
              <span className={`text-sm font-semibold ${done || current ? "text-text" : "text-muted"}`}>{s.title}</span>
              <span className="-mt-1.5 hidden text-xs text-faint sm:block">{s.text}</span>
            </div>
            {i < STEPS.length - 1 && (
              <span className="relative mx-1 mt-[21px] h-[2px] flex-1">
                <span className="absolute inset-0 border-t-2 border-dashed border-line-strong" />
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-accent transition-all duration-700"
                  style={{ width: done ? "100%" : "0%" }}
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
