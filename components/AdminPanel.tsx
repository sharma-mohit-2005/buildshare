"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminTokenFor, removeMyUpload } from "@/lib/my-uploads";
import { TrashIcon } from "./icons";

/** Shows a Delete button when the visitor has this build's admin token (URL or this browser). */
export function AdminPanel({ id, tokenFromUrl }: { id: string; tokenFromUrl: string | null }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(tokenFromUrl);
  const [state, setState] = useState<"idle" | "confirm" | "deleting" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!tokenFromUrl) setToken(adminTokenFor(id));
  }, [id, tokenFromUrl]);

  if (!token) return null;

  async function remove() {
    setState("deleting");
    const res = await fetch(`/api/b/${id}`, { method: "DELETE", headers: { "x-admin-token": token! } });
    if (res.ok) {
      removeMyUpload(id);
      router.replace("/builds");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || "Could not delete the build.");
      setState("error");
    }
  }

  return (
    <div className="mt-6 rounded-2xl border border-danger/30 bg-danger-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">You uploaded this build</p>
          <p className="text-xs text-muted">Deleting removes the file for everyone right away.</p>
        </div>
        {state === "confirm" ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setState("idle")}
              className="rounded-full border border-line px-3 py-2 text-sm text-muted hover:text-text"
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={remove}
              className="rounded-full bg-danger px-4 py-2 text-sm font-semibold text-white"
            >
              Yes, delete
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={state === "deleting"}
            onClick={() => setState("confirm")}
            className="inline-flex items-center gap-1.5 rounded-full border border-danger/40 px-3 py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-60"
          >
            <TrashIcon /> {state === "deleting" ? "Deleting…" : "Delete build"}
          </button>
        )}
      </div>
      {state === "error" && <p className="mt-2 text-sm text-danger">{message}</p>}
    </div>
  );
}
