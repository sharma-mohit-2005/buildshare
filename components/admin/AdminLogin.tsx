"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogoMark } from "../Logo";
import { ShieldIcon } from "../icons";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not log in.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-20">
      <div className="relative">
        <LogoMark className="h-14 w-14" />
        <span className="absolute -bottom-1.5 -right-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-bg bg-accent text-white">
          <ShieldIcon className="h-3.5 w-3.5" />
        </span>
      </div>
      <h1 className="mt-6 text-3xl font-bold">Admin</h1>
      <p className="mt-1.5 text-center text-muted">Manage every build on BuildShare.</p>

      <form onSubmit={submit} className="mt-8 w-full rounded-3xl border border-line bg-surface p-5">
        <label className="block text-sm font-semibold" htmlFor="admin-password">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 w-full rounded-2xl border border-line bg-bg px-4 py-3 outline-none focus:border-accent/60"
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={busy || !password}
          className="mt-4 w-full rounded-full bg-accent px-4 py-3 font-semibold text-white transition hover:bg-accent-strong disabled:opacity-50"
        >
          {busy ? "Checking…" : "Log in"}
        </button>
      </form>
    </div>
  );
}
