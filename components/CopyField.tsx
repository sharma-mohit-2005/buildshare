"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

export function CopyField({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement("textarea");
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div>
      {label && <div className="mb-1.5 text-xs font-medium text-muted">{label}</div>}
      <div className="flex items-stretch overflow-hidden rounded-xl border border-line bg-bg">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-[13px] text-text outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 border-l border-line px-3.5 text-sm font-medium text-text transition hover:bg-surface-2"
        >
          {copied ? <CheckIcon className="h-4 w-4 text-accent" /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
