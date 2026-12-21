import { HeroUpload } from "@/components/hero/HeroUpload";
import {
  BoltIcon,
  ChartIcon,
  ChevronIcon,
  ClockIcon,
  NoteIcon,
  QrIcon,
  ShieldIcon,
} from "@/components/icons";

const howItWorks = [
  {
    n: "1",
    title: "Drop your APK or IPA",
    text: "BuildShare reads the app name, version, package and icon from the APK or IPA right in your browser. Add a changelog and choose how long the link stays alive.",
  },
  {
    n: "2",
    title: "It uploads straight to storage",
    text: "The file goes in 10 MB chunks directly to Cloudflare R2, four at a time. A chunk that fails on bad Wi-Fi retries by itself, so the upload doesn't start over.",
  },
  {
    n: "3",
    title: "Send the link to QA",
    text: "QA opens the link or scans the QR code on the test phone and taps Download (Android) or Install (iPhone). No account, no app to install first.",
  },
];

const features = [
  { icon: BoltIcon, title: "500 MB uploads", text: "Room for heavy debug builds. A 300 MB APK or IPA fits easily." },
  { icon: ShieldIcon, title: "No login", text: "No signup for devs or QA. Nothing to remember." },
  { icon: QrIcon, title: "Install link + QR", text: "Open on the phone directly, or scan from a laptop screen." },
  { icon: NoteIcon, title: "Changelog", text: "Tell QA what changed so they know what to test." },
  { icon: ClockIcon, title: "Auto-expiry", text: "1 to 14 days. Expired builds are deleted daily to free space." },
  { icon: ChartIcon, title: "Download count", text: "See whether QA actually pulled the build." },
];

const faqs = [
  {
    q: "Is there a size limit?",
    a: "Each APK or IPA can be up to 500 MB. All builds together can use up to 9 GB, which keeps us inside Cloudflare R2's free 10 GB. If storage is full, wait for old builds to expire or delete one you uploaded.",
  },
  {
    q: "How long do links work?",
    a: "You pick 1, 3, 7 or 14 days at upload. After that the install page shows Expired and the file is deleted in the next daily cleanup.",
  },
  {
    q: "Who can see my builds?",
    a: "Anyone with the link can download a build, and the Builds page lists recent uploads for the team. Don't upload release builds signed with production keys or builds containing secrets.",
  },
  {
    q: "How do I delete a build?",
    a: "Use the admin link shown after upload. It is also saved in the browser you uploaded from, under Builds → Uploaded from this browser.",
  },
  {
    q: "QA's phone says the app can't be installed. Why?",
    a: "Android blocks APKs from unknown sources by default. On the phone, allow installs for the browser you downloaded with (Settings → Apps → Special access → Install unknown apps). If an older build signed with a different key is installed, uninstall it first.",
  },
  {
    q: "Can I share iOS builds?",
    a: "Yes. Upload an .ipa signed for Ad Hoc, Development or Enterprise distribution. Testers open the link in Safari on the iPhone and tap Install on iPhone. With Ad Hoc and Development builds, the iPhone's UDID must be in the build's provisioning profile; the install page shows the profile type and how many devices it covers.",
  },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="hero-glow pointer-events-none absolute inset-0" />
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Free · No login · Up to 500 MB
            </span>
          </div>
          <h1 className="mt-6 text-center text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
            Share Android &amp; iOS builds
            <br />
            with QA{" "}
            <span className="relative inline-block whitespace-nowrap text-accent">
              <span className="text-shine">in seconds</span>
              <svg
                viewBox="0 0 220 12"
                className="absolute -bottom-2 left-0 h-3 w-full text-accent"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M2 9C60 3 150 2 218 7" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" />
              </svg>
            </span>
            .
          </h1>
          <p className="mx-auto mt-7 max-w-xl text-center text-base text-muted sm:text-lg">
            Upload an APK or IPA, get an install link and QR code, send it to your testers. Your own
            team tool, so it&apos;s up when you need it.
          </p>

          <div className="mt-10">
            <HeroUpload />
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-16 border-t border-line py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">
            From build to tester in 3 steps
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted">
            No email attachments, no Drive links, no waiting for a third-party site to come back up.
          </p>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {howItWorks.map((s) => (
              <div key={s.n} className="rounded-3xl border border-line bg-surface p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink font-display text-lg font-bold text-cream">
                  {s.n}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">What you get</h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="bg-surface p-6">
                <f.icon className="h-6 w-6 text-accent" />
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Questions</h2>
          <div className="mt-10 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-3xl border border-line bg-surface">
                <summary className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4 font-medium">
                  {f.q}
                  <ChevronIcon className="chevron h-4 w-4 shrink-0 text-muted transition" />
                </summary>
                <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
