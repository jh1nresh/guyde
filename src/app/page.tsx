import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  Chrome,
  Code2,
  Crosshair,
  Database,
  ExternalLink,
  GitBranch,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { getDemoBySlug, listDemos } from "@/lib/db";
import { DemoPlayer } from "@/components/DemoPlayer";
import { GuydeLogo } from "@/components/GuydeLogo";
import { CopyButton } from "@/components/CopyButton";

export const dynamic = "force-dynamic";

const COMPARISON_ROWS = [
  {
    feature: "Pricing Model",
    guydeSelf: "Free forever (AGPL-3.0)",
    guydeCloud: "$25 / mo flat",
    supademo: "$36 / seat / mo",
    arcade: "$42 / seat / mo",
    navattic: "$500 / mo+",
  },
  {
    feature: "5-Seat Team Annual Cost",
    guydeSelf: "$0 / yr",
    guydeCloud: "$300 / yr",
    supademo: "$2,160 / yr",
    arcade: "$2,520 / yr",
    navattic: "$6,000+ / yr",
  },
  {
    feature: "Interactive Hotspot + Zoom Studio",
    guydeSelf: true,
    guydeCloud: true,
    supademo: true,
    arcade: true,
    navattic: true,
  },
  {
    feature: "Manifest V3 Chrome Capture",
    guydeSelf: true,
    guydeCloud: true,
    supademo: true,
    arcade: true,
    navattic: true,
  },
  {
    feature: "Self-Host with SQLite / Postgres",
    guydeSelf: true,
    guydeCloud: true,
    supademo: false,
    arcade: false,
    navattic: false,
  },
  {
    feature: "Own Raw Funnel Analytics",
    guydeSelf: true,
    guydeCloud: true,
    supademo: false,
    arcade: false,
    navattic: false,
  },
  {
    feature: "Remove Watermark & Custom Domains",
    guydeSelf: "ee/ license",
    guydeCloud: true,
    supademo: "Paid tier",
    arcade: "Paid tier",
    navattic: true,
  },
];

function renderCell(value: string | boolean, highlight = false) {
  if (typeof value === "boolean") {
    return value ? (
      <Check
        className={`mx-auto h-4 w-4 ${highlight ? "text-[#FF5A36]" : "text-emerald-400"}`}
      />
    ) : (
      <X className="mx-auto h-4 w-4 text-[#525262]" />
    );
  }
  return (
    <span className={highlight ? "font-semibold text-white" : "text-[#A6A6B6]"}>
      {value}
    </span>
  );
}

export default function LandingPage() {
  const flagshipDemo = getDemoBySlug("demo") ?? (() => {
    const first = listDemos()[0];
    return first ? getDemoBySlug(first.slug) : null;
  })();

  const dockerQuickstart = `git clone https://github.com/jh1nresh/guyde.git && cd guyde
docker compose up -d
# Studio & Player live at http://localhost:3103`;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F5F5F7]">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0A0A0C]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="transition hover:opacity-90">
            <GuydeLogo size={26} />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#9A9AA8] md:flex">
            <a href="#live-demo" className="transition hover:text-white">
              Live Demo
            </a>
            <a href="#features" className="transition hover:text-white">
              Capabilities
            </a>
            <a href="#compare" className="transition hover:text-white">
              Compare
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
            <a href="#self-host" className="transition hover:text-white">
              Self-Host
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/jh1nresh/guyde"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#D2D2DE] transition hover:border-white/20 hover:text-white"
            >
              <GitBranch className="h-3.5 w-3.5 text-[#9A9AA8]" />
              GitHub
            </a>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5A36] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(255,90,54,0.35)] transition hover:brightness-110"
            >
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Live Embedded Guyde Demo */}
      <section className="relative overflow-hidden border-b border-white/[0.06] bg-studio-grid">
        {/* Warm Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[780px] -translate-x-1/2 rounded-full opacity-25 blur-[130px]"
          style={{
            background: "radial-gradient(circle, #FF5A36 0%, rgba(255,176,32,0.18) 55%, transparent 100%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-14 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#14141A]/90 px-3.5 py-1 text-xs text-[#C8C8D6]">
              <span className="h-2 w-2 rounded-full bg-[#FF5A36]" />
              Open-Source Supademo &amp; Arcade Alternative · AGPL-3.0
            </div>

            <h1 className="text-4xl font-bold tracking-[-0.035em] text-white sm:text-6xl sm:leading-[1.05]">
              Interactive product demos without the{" "}
              <span className="text-[#FF5A36]">$42/seat tax.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#9D9DAD] sm:text-lg">
              Capture real browser clicks with our Manifest V3 Chrome extension, craft
              smooth pan-and-zoom hotspot walkthroughs in Studio, embed with one snippet,
              and keep 100% of your step-funnel analytics in SQLite or Postgres.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A36] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_36px_-8px_rgba(255,90,54,0.65)] transition hover:brightness-110"
              >
                Launch Visual Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/d/demo"
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#14141A] px-5 py-3 text-sm font-medium text-[#E5E5EC] transition hover:border-white/25 hover:bg-[#1B1B23]"
              >
                <Play className="h-4 w-4 text-[#FF5A36]" />
                Standalone Player (/d/demo)
              </Link>
            </div>
          </div>

          {/* Live Interactive Product Demo Built With Guyde */}
          <div id="live-demo" className="mx-auto mt-12 max-w-5xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#9A9AA8]">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#FF5A36]" />
                Live Interactive Demo — Click the pulsing pin to try Guyde right now
              </div>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FF7B5C] hover:underline"
              >
                Edit this exact demo in Studio
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {flagshipDemo && <DemoPlayer demo={flagshipDemo} trackAnalytics={true} />}
          </div>
        </div>
      </section>

      {/* 4-Card Capabilities Bento */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-12 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[#FF5A36]">
            Built For Product &amp; DevRel Teams
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Everything you pay $2,500/yr for — in one self-hosted Next.js app.
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#111116] p-6 transition hover:border-white/15">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FF5A36]/30 bg-[#FF5A36]/10 text-[#FF5A36]">
              <Crosshair className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-white">
              Click-to-Place Hotspot &amp; Smooth Zoom Studio
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9A9AA8]">
              Upload PNG, JPEG, or WebP product captures, click or drag directly on the
              canvas to pin exact <code className="text-white">(x%, y%)</code> coordinates,
              dial in 1.0x–3.0x camera zoom, and auto-position crisp unscaled tooltips.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111116] p-6 transition hover:border-white/15">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFB020]/30 bg-[#FFB020]/10 text-[#FFB020]">
              <Chrome className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-white">
              Manifest V3 Chrome Extension Recorder
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9A9AA8]">
              Included right in <code className="text-white">/extension</code>. Record live
              click coordinates, element labels, and visible tab screenshots step-by-step,
              then upload straight into your server via{" "}
              <code className="text-white">/api/demos/import-capture</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111116] p-6 transition hover:border-white/15">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-white">
              Real Step-by-Step Drop-off Funnel Analytics
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9A9AA8]">
              Track unique demo views, per-step retention, exact drop-off step, completions,
              and end-card CTA clicks without third-party scripts or SaaS lock-in.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111116] p-6 transition hover:border-white/15">
            <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-400/10 text-sky-400">
              <Code2 className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-white">
              Embed Anywhere with /embed.js or Iframe
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9A9AA8]">
              Drop a responsive <code className="text-white">&lt;iframe&gt;</code>, auto-resizing{" "}
              <code className="text-white">embed.js</code> snippet, or programmatic{" "}
              <code className="text-white">window.Guyde.openModal()</code> tour into any docs
              or marketing page.
            </p>
          </div>
        </div>
      </section>

      {/* Competitor Comparison Table */}
      <section
        id="compare"
        className="border-y border-white/[0.06] bg-[#0D0D11] py-20"
      >
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#FF5A36]">
                Transparent Comparison
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Guyde vs Supademo, Arcade &amp; Navattic
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#9A9AA8]">
              Why pay $2,160–$6,000/year per team just to show clickable product screenshots on your homepage?
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.09] bg-[#111116]">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#15151C]">
                  <th className="px-5 py-4 font-semibold text-[#A2A2B4]">Capability</th>
                  <th className="px-4 py-4 text-center font-semibold text-white">
                    Guyde OSS
                    <span className="mt-0.5 block font-mono text-[10px] font-normal text-[#FF7B5C]">
                      Self-Hosted
                    </span>
                  </th>
                  <th className="px-4 py-4 text-center font-semibold text-white bg-[#FF5A36]/[0.07]">
                    Guyde Cloud Pro
                    <span className="mt-0.5 block font-mono text-[10px] font-normal text-[#FFB020]">
                      $25/mo flat
                    </span>
                  </th>
                  <th className="px-4 py-4 text-center font-medium text-[#9A9AA8]">
                    Supademo
                    <span className="mt-0.5 block font-mono text-[10px]">$36/seat/mo</span>
                  </th>
                  <th className="px-4 py-4 text-center font-medium text-[#9A9AA8]">
                    Arcade
                    <span className="mt-0.5 block font-mono text-[10px]">$42/seat/mo</span>
                  </th>
                  <th className="px-4 py-4 text-center font-medium text-[#9A9AA8]">
                    Navattic
                    <span className="mt-0.5 block font-mono text-[10px]">$500/mo</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-white/[0.015]">
                    <td className="px-5 py-3.5 font-medium text-[#E5E5EC]">{row.feature}</td>
                    <td className="px-4 py-3.5 text-center">{renderCell(row.guydeSelf, true)}</td>
                    <td className="px-4 py-3.5 text-center bg-[#FF5A36]/[0.04]">
                      {renderCell(row.guydeCloud, true)}
                    </td>
                    <td className="px-4 py-3.5 text-center">{renderCell(row.supademo)}</td>
                    <td className="px-4 py-3.5 text-center">{renderCell(row.arcade)}</td>
                    <td className="px-4 py-3.5 text-center">{renderCell(row.navattic)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Open-Core Pricing Section */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-12 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-[#FF5A36]">
            Open-Core Pricing
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Free to self-host forever. Flat-rate Cloud Pro.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#9A9AA8]">
            No punitive per-seat multipliers. Pay one flat workspace price only when you want managed hosting and commercial Pro add-ons.
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
          {/* Self-Hosted AGPL-3.0 */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111116] p-7">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider text-[#9A9AA8]">
                  Community · AGPL-3.0
                </span>
                <Database className="h-4 w-4 text-[#9A9AA8]" />
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold text-white">$0</span>
                <span className="text-sm text-[#8E8E9E]">/ forever</span>
              </div>
              <p className="mt-2.5 text-sm text-[#9A9AA8]">
                Zero-config SQLite or Docker Compose + PostgreSQL on your own infrastructure.
              </p>

              <ul className="mt-6 space-y-2.5 text-xs text-[#D4D4E0]">
                {[
                  "Unlimited interactive demos & unlimited steps",
                  "Visual Hotspot & Pan/Zoom Studio editor",
                  "Manifest V3 Chrome Extension capture",
                  "Responsive /embed.js & iframe player",
                  "Real step drop-off funnel analytics in your DB",
                  "Subtle 'Made with Guyde' player badge",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/studio"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.05] py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.1]"
            >
              Launch Local Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Cloud Pro / ee/ */}
          <div className="relative flex flex-col justify-between rounded-2xl border border-[#FF5A36]/45 bg-gradient-to-b from-[#171315] to-[#111116] p-7 shadow-[0_24px_60px_-24px_rgba(255,90,54,0.35)]">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#FF7B5C]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Cloud Pro · Flat Team Plan
                </span>
                <span className="rounded-full bg-[#FF5A36]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#FF7B5C]">
                  Save 88%
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold text-white">$25</span>
                <span className="text-sm text-[#A2A2B4]">/ month · unlimited seats</span>
              </div>
              <p className="mt-2.5 text-sm text-[#A8A8B8]">
                Managed global CDN hosting + commercial <code className="text-white">ee/</code> unlocks for growing teams.
              </p>

              <ul className="mt-6 space-y-2.5 text-xs text-[#ECECF4]">
                {[
                  "Everything in Community Self-Hosted",
                  "Remove 'Made with Guyde' watermark badge",
                  "Custom domains (demos.yourdomain.com)",
                  "AI voiceover narration hooks per step",
                  "Lead-capture email gate before step N",
                  "Team workspaces, RBAC & priority support",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF5A36]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/studio"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A36] py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
            >
              Try Studio Free Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 1-Minute Self-Host Quickstart */}
      <section id="self-host" className="border-t border-white/[0.06] bg-[#0D0D11] py-20">
        <div className="mx-auto max-w-4xl px-5">
          <div className="rounded-2xl border border-white/10 bg-[#111116] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-5 w-5 text-[#FF5A36]" />
                <h3 className="text-lg font-semibold text-white">
                  1-Minute Self-Host Quickstart
                </h3>
              </div>
              <CopyButton text={dockerQuickstart} label="Copy Command" />
            </div>

            <p className="mt-2 text-sm text-[#9A9AA8]">
              Boots with zero external dependencies using SQLite, or attach PostgreSQL with the included{" "}
              <code className="text-white">docker-compose.yml</code> and{" "}
              <code className="text-white">db/schema.postgres.sql</code>.
            </p>

            <pre className="mt-4 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#08080A] p-4 font-mono text-xs leading-relaxed text-[#E2E2EE]">
              {dockerQuickstart}
            </pre>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#8E8E9E]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Magic-byte upload validation &amp; XSS-safe CTAs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[#FFB020]" />
                Seeded 5-step demo ready on first boot
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] bg-[#0A0A0C] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#7E7E90] sm:flex-row">
          <div className="flex items-center gap-3">
            <GuydeLogo size={20} />
            <span>· Open-Source Interactive Product Demos (AGPL-3.0)</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/studio" className="hover:text-white">
              Studio
            </Link>
            <Link href="/d/demo" className="hover:text-white">
              Live Demo
            </Link>
            <Link href="/embed/demo" className="hover:text-white">
              Embed Player
            </Link>
            <a
              href="https://github.com/jh1nresh/guyde"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
