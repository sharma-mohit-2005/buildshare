export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#14131e" />
      <path
        d="M9 13.5 16 9.5l7 4v8L16 25.5l-7-4z"
        fill="none"
        stroke="#f2e7cc"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M16 20.5v-7m0 0-2.8 2.8M16 13.5l2.8 2.8" stroke="#eb2d10" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight">
        Build<span className="text-accent">Share</span>
      </span>
    </span>
  );
}
