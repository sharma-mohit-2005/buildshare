import Link from "next/link";
import { Logo } from "./Logo";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="BuildShare home">
          <Logo />
        </Link>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            href="/builds"
            className="rounded-lg px-3 py-2 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            Builds
          </Link>
          <Link
            href="/#how"
            className="hidden rounded-lg px-3 py-2 text-muted transition hover:bg-surface-2 hover:text-text sm:block"
          >
            How it works
          </Link>
          <Link
            href="/#upload"
            className="ml-1 rounded-lg bg-accent px-3.5 py-2 font-medium text-accent-ink transition hover:bg-accent-strong"
          >
            Upload APK
          </Link>
        </div>
      </nav>
    </header>
  );
}
