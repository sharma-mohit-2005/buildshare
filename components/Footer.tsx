import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-faint sm:flex-row sm:px-6">
        <span className="flex items-center gap-2">
          <LogoMark className="h-6 w-6" />
          BuildShare. Internal build sharing for the team.
        </span>
        <span>Files are stored on Cloudflare R2 and deleted when they expire.</span>
      </div>
    </footer>
  );
}
