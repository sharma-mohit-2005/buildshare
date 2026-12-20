"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readMyUploads, type MyUpload } from "@/lib/my-uploads";

/** Builds uploaded from this browser; the admin token lives in localStorage. */
export function MyUploads({ liveIds }: { liveIds: string[] }) {
  const [mine, setMine] = useState<MyUpload[] | null>(null);
  useEffect(() => setMine(readMyUploads()), []);

  if (!mine) return null;
  const live = mine.filter((u) => liveIds.includes(u.id));
  if (live.length === 0) return null;

  return (
    <section className="mb-10">
      <h2 className="text-sm font-semibold text-muted">Uploaded from this browser</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {live.map((u) => (
          <Link
            key={u.id}
            href={`/b/${u.id}?admin=${u.adminToken}`}
            className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm hover:border-line-strong"
          >
            {u.appName}
            {u.versionName ? <span className="ml-1.5 font-mono text-xs font-semibold text-lav-ink">v{u.versionName}</span> : null}
            <span className="ml-2 text-xs text-faint">manage</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
