"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger-soft text-2xl text-danger">
        !
      </span>
      <h1 className="mt-5 text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">
        BuildShare couldn&apos;t reach its storage. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink"
      >
        Try again
      </button>
    </div>
  );
}
