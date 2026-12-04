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
  Layers,
  Play,
  ShieldCheck,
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
    feature: "Pricing model",
    guydeSelf: "$0 / forever (AGPL-3.0)",
    guydeCloud: "$25 / mo flat",
    supademo: "$36 / seat / mo",
    arcade: "$42 / seat / mo",
    navattic: "$500 / mo+",
  },
  {
    feature: "5-seat team annual cost",
    guydeSelf: "$0 / yr",
    guydeCloud: "$300 / yr",
    supademo: "$2,160 / yr",
    arcade: "$2,520 / yr",
    navattic: "$6,000+ / yr",
  },
  {
    feature: "Interactive hotspot and zoom studio",
    guydeSelf: true,
    guydeCloud: true,
    supademo: true,
    arcade: true,
    navattic: true,
  },
  {
    feature: "Manifest V3 Chrome capture",
    guydeSelf: true,
    guydeCloud: true,
    supademo: true,
    arcade: true,
    navattic: true,
  },
  {
    feature: "Self-host with SQLite or Postgres",
    guydeSelf: true,
    guydeCloud: true,
    supademo: false,
    arcade: false,
    navattic: false,
  },
  {
    feature: "Own raw funnel analytics",
    guydeSelf: true,
    guydeCloud: true,
    supademo: false,
    arcade: false,
    navattic: false,
  },
  {
    feature: "Remove watermark and custom domains",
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
        className={`mx-auto h-4 w-4 ${highlight ? "text-[#4CC38A]" : "text-[#7A8296]"}`}
        strokeWidth={1.5}
      />
    ) : (
      <X className="mx-auto h-4 w-4 text-[#7A8296]/50" strokeWidth={1.5} />
    );
  }
  return (
    <span
      className={`font-mono text-[13px] tabular-nums ${
        highlight ? "font-medium text-[#EEF0F5]" : "text-[#A3A9B8]"
      }`}
    >
      {value}
    </span>
  );
}

export default function LandingPage() {
  const flagshipDemo =
    getDemoBySlug("demo") ??
    (() => {
      const first = listDemos()[0];
      return first ? getDemoBySlug(first.slug) : null;
    })();

  const dockerQuickstart = `git clone https://github.com/jh1nresh/guyde.git && cd guyde
docker compose up -d
# Studio & Player live at http://localhost:3103`;

  return (
    <div className="min-h-screen bg-[#0B0D14] text-[#EEF0F5]">
      {/* Quiet Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6">
          <Link
            href="/"
            className="transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50 rounded-md"
          >
            <GuydeLogo size={20} />
          </Link>

          <nav className="hidden items-center gap-6 text-[14px] font-normal text-[#A3A9B8] md:flex">
            <a
              href="#live-demo"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Live demo
            </a>
            <a
              href="#features"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Capabilities
            </a>
            <a
              href="#compare"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Compare
            </a>
            <a
              href="#pricing"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Pricing
            </a>
            <a
              href="#self-host"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Self-host
            </a>
          </nav>

          <div className="flex items-center gap-5">
            <a
              href="https://github.com/jh1nresh/guyde"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden text-[14px] font-normal text-[#A3A9B8] transition-colors duration-150 hover:text-[#EEF0F5] sm:inline"
            >
              GitHub
            </a>
            <Link
              href="/studio"
              className="inline-flex h-[34px] items-center gap-2 rounded-[8px] bg-[#EEF0F5] px-4 text-[13px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50"
            >
              <span>Open Studio</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Scene Hero + Rising Live Interactive Guyde Window */}
      <section className="relative overflow-hidden border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]">
        {/* Stepped frosted-glass browser walkthrough frames anchored right, seamlessly blended into Ink Dark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[540px] select-none overflow-hidden sm:h-[580px]"
        >
          <div className="relative mx-auto h-full max-w-[1440px]">
            <div className="absolute right-0 top-2 h-[540px] w-full max-w-[1000px] sm:top-4 sm:h-[560px] lg:right-6">
              <img
                src="/images/hero-scene.jpg"
                alt="Three stepped dark frosted-glass browser frames connected by an optical sky-blue hotspot step path and click cursor"
                width={1376}
                height={768}
                fetchPriority="high"
                className="h-full w-full object-cover object-right opacity-20 md:opacity-45 lg:object-center lg:opacity-100"
              />
              {/* Left-to-right calm reading bed for left-aligned editorial headline */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, #0B0D14 0%, rgba(11,13,20,0.92) 20%, rgba(11,13,20,0) 43%)",
                }}
              />
              {/* Right subtle fade for ultrawide screens */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(270deg, #0B0D14 0%, rgba(11,13,20,0) 7%)",
                }}
              />
              {/* Bottom & top seamless fade into #0B0D14 */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, #0B0D14 0%, rgba(11,13,20,0) 10%, rgba(11,13,20,0) 88%, #0B0D14 100%)",
                }}
              />
            </div>
          </div>
        </div>

        <div className="relative mx-auto max-w-[1200px] px-6 pb-20 pt-24 sm:pt-28">
          {/* Left-aligned editorial hero block */}
          <div className="guyde-enter max-w-[620px] text-left">
            <h1 className="text-[40px] font-medium leading-[1.05] tracking-[-0.03em] text-[#EEF0F5] sm:text-[60px]">
              Interactive product demos without the $42/seat tax
            </h1>

            <p className="mt-6 max-w-[36rem] text-[18px] font-normal leading-[28px] text-[#A3A9B8]">
              Capture live browser clicks with our Manifest V3 Chrome extension, compose
              smooth pan-and-zoom hotspot steps in Studio, embed with one snippet, and keep
              every step-funnel event in SQLite or Postgres.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/studio"
                className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#EEF0F5] px-5 text-[14px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50"
              >
                <span>Open Visual Studio</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/d/demo"
                className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[rgba(238,240,245,0.12)] bg-[#1A1E28]/90 px-5 text-[14px] font-medium text-[#EEF0F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[rgba(238,240,245,0.22)] hover:bg-[#222736] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50"
              >
                <Play className="h-4 w-4 text-[#A3A9B8]" strokeWidth={1.5} />
                <span>Standalone player</span>
              </Link>
            </div>
          </div>

          {/* Real Clickable Guyde Window Rising Cleanly from the Bottom */}
          <div id="live-demo" className="mt-16 sm:mt-20">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#A3A9B8]">
                <span className="font-medium text-[#EEF0F5]">Interactive walkthrough</span>
                <span className="text-[#7A8296]">·</span>
                <span className="text-[#7A8296]">Click the optical pin or step with</span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="guyde-keycap">←</kbd>
                  <kbd className="guyde-keycap">→</kbd>
                  <kbd className="guyde-keycap">Esc</kbd>
                </span>
              </div>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 text-[13px] font-normal text-[#A3A9B8] transition-colors duration-150 hover:text-[#EEF0F5]"
              >
                <span>Edit this demo in Studio</span>
                <ExternalLink className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              </Link>
            </div>

            {flagshipDemo && (
              <DemoPlayer demo={flagshipDemo} trackAnalytics={true} tone="ink" />
            )}
          </div>
        </div>
      </section>

      {/* Capabilities — Varied 12-Column Editorial Rhythm */}
      <section id="features" className="mx-auto max-w-[1200px] px-6 py-24">
        <div className="mb-12 max-w-2xl">
          <p className="text-[13px] font-normal text-[#7A8296]">
            Built for product and DevRel teams
          </p>
          <h2 className="mt-3 text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-[#EEF0F5] sm:text-[36px]">
            Everything you pay $2,500/yr for, in one self-hosted Next.js app
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 md:col-span-7">
            <div className="flex items-center justify-between">
              <Crosshair className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span className="font-mono text-[12px] tabular-nums text-[#7A8296]">
                1.0x – 3.0x optical zoom
              </span>
            </div>
            <h3 className="mt-5 text-[16px] font-medium leading-6 text-[#EEF0F5]">
              Click-to-place hotspot and zoom studio
            </h3>
            <p className="mt-2 max-w-xl text-[14px] leading-6 text-[#A3A9B8]">
              Upload PNG, JPEG, or WebP captures, click or drag directly on the canvas to pin
              exact <code className="font-mono text-[13px] text-[#EEF0F5]">(x%, y%)</code>{" "}
              coordinates, dial in smooth camera zoom, and auto-anchor sharp unscaled tooltips.
            </p>
          </div>

          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 md:col-span-5">
            <div className="flex items-center justify-between">
              <Chrome className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span className="font-mono text-[12px] text-[#7A8296]">Manifest V3</span>
            </div>
            <h3 className="mt-5 text-[16px] font-medium leading-6 text-[#EEF0F5]">
              Chrome extension capture
            </h3>
            <p className="mt-2 text-[14px] leading-6 text-[#A3A9B8]">
              Included in <code className="font-mono text-[13px] text-[#EEF0F5]">/extension</code>.
              Record click coordinates, element labels, and visible tab screenshots step by step,
              then import via{" "}
              <code className="font-mono text-[13px] text-[#EEF0F5]">/api/demos/import-capture</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 md:col-span-5">
            <div className="flex items-center justify-between">
              <BarChart3 className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span className="font-mono text-[12px] text-[#7A8296]">SQLite / Postgres</span>
            </div>
            <h3 className="mt-5 text-[16px] font-medium leading-6 text-[#EEF0F5]">
              Step-by-step funnel analytics
            </h3>
            <p className="mt-2 text-[14px] leading-6 text-[#A3A9B8]">
              Track unique demo views, per-step retention, exact drop-off step, completions,
              and end-card CTA clicks without third-party scripts or SaaS lock-in.
            </p>
          </div>

          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 md:col-span-7">
            <div className="flex items-center justify-between">
              <Code2 className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span className="font-mono text-[12px] text-[#7A8296]">/embed.js</span>
            </div>
            <h3 className="mt-5 text-[16px] font-medium leading-6 text-[#EEF0F5]">
              Embed anywhere with /embed.js or iframe
            </h3>
            <p className="mt-2 max-w-xl text-[14px] leading-6 text-[#A3A9B8]">
              Drop a responsive <code className="font-mono text-[13px] text-[#EEF0F5]">&lt;iframe&gt;</code>,
              auto-resizing <code className="font-mono text-[13px] text-[#EEF0F5]">embed.js</code> snippet,
              or programmatic{" "}
              <code className="font-mono text-[13px] text-[#EEF0F5]">window.Guyde.openModal()</code>{" "}
              tour into any docs or marketing page.
            </p>
          </div>
        </div>
      </section>

      {/* Competitor Comparison Table */}
      <section
        id="compare"
        className="border-y border-[rgba(238,240,245,0.08)] bg-[#07080D]/60 py-24"
      >
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-[13px] font-normal text-[#7A8296]">
                Transparent comparison
              </p>
              <h2 className="mt-3 text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-[#EEF0F5] sm:text-[36px]">
                Guyde vs Supademo, Arcade, and Navattic
              </h2>
            </div>
            <p className="max-w-md text-[14px] leading-6 text-[#A3A9B8]">
              Why pay $2,160–$6,000 per year per team just to show clickable product screenshots on your homepage
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C]">
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[rgba(238,240,245,0.08)] bg-[#1A1E28]/50">
                  <th className="px-6 py-4 font-medium text-[#A3A9B8]">Capability</th>
                  <th className="px-4 py-4 text-center font-medium text-[#EEF0F5]">
                    Guyde OSS
                    <span className="mt-1 block font-mono text-[12px] font-normal text-[#7A8296]">
                      Self-hosted
                    </span>
                  </th>
                  <th className="bg-[#1A1E28]/70 px-4 py-4 text-center font-medium text-[#EEF0F5]">
                    Guyde Cloud Pro
                    <span className="mt-1 block font-mono text-[12px] font-normal tabular-nums text-[#38BDF8]">
                      $25 / mo flat
                    </span>
                  </th>
                  <th className="px-4 py-4 text-center font-normal text-[#A3A9B8]">
                    Supademo
                    <span className="mt-1 block font-mono text-[12px] tabular-nums text-[#7A8296]">
                      $36 / seat / mo
                    </span>
                  </th>
                  <th className="px-4 py-4 text-center font-normal text-[#A3A9B8]">
                    Arcade
                    <span className="mt-1 block font-mono text-[12px] tabular-nums text-[#7A8296]">
                      $42 / seat / mo
                    </span>
                  </th>
                  <th className="px-4 py-4 text-center font-normal text-[#A3A9B8]">
                    Navattic
                    <span className="mt-1 block font-mono text-[12px] tabular-nums text-[#7A8296]">
                      $500 / mo
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(238,240,245,0.08)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.feature}
                    className="transition-colors duration-150 hover:bg-[rgba(238,240,245,0.02)]"
                  >
                    <td className="px-6 py-4 font-normal text-[#EEF0F5]">{row.feature}</td>
                    <td className="px-4 py-4 text-center">{renderCell(row.guydeSelf, true)}</td>
                    <td className="bg-[#1A1E28]/40 px-4 py-4 text-center">
                      {renderCell(row.guydeCloud, true)}
                    </td>
                    <td className="px-4 py-4 text-center">{renderCell(row.supademo)}</td>
                    <td className="px-4 py-4 text-center">{renderCell(row.arcade)}</td>
                    <td className="px-4 py-4 text-center">{renderCell(row.navattic)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Open-Core Pricing Section */}
      <section id="pricing" className="mx-auto max-w-[1200px] px-6 py-24">
        <div className="mb-12 max-w-2xl">
          <p className="text-[13px] font-normal text-[#7A8296]">
            Open-core pricing
          </p>
          <h2 className="mt-3 text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-[#EEF0F5] sm:text-[36px]">
            Free to self-host forever, flat-rate Cloud Pro
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-[#A3A9B8]">
            No per-seat multipliers. Pay one flat workspace price only when you want managed
            hosting and commercial Pro unlocks.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Self-Hosted AGPL-3.0 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-8">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] text-[#7A8296]">
                  Community · AGPL-3.0
                </span>
                <Database className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-[36px] font-medium leading-none tabular-nums text-[#EEF0F5]">
                  $0
                </span>
                <span className="text-[14px] text-[#7A8296]">/ forever</span>
              </div>
              <p className="mt-3 text-[14px] leading-6 text-[#A3A9B8]">
                Zero-config SQLite or Docker Compose with PostgreSQL on your own infrastructure.
              </p>

              <ul className="mt-6 space-y-3 text-[14px] text-[#A3A9B8]">
                {[
                  "Unlimited interactive demos and steps",
                  "Visual hotspot and pan-and-zoom Studio editor",
                  "Manifest V3 Chrome extension capture",
                  "Responsive /embed.js and iframe player",
                  "Step drop-off funnel analytics in your database",
                  "Subtle Made with Guyde player badge",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <Check className="h-4 w-4 shrink-0 text-[#4CC38A]" strokeWidth={1.5} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/studio"
              className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-[rgba(238,240,245,0.12)] bg-[#1A1E28] text-[14px] font-medium text-[#EEF0F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[rgba(238,240,245,0.2)] hover:bg-[#222736] active:scale-[0.98]"
            >
              <span>Launch local Studio</span>
              <ArrowRight className="h-4 w-4 text-[#A3A9B8]" strokeWidth={1.5} />
            </Link>
          </div>

          {/* Cloud Pro / ee/ */}
          <div className="flex flex-col justify-between rounded-2xl border border-[rgba(56,189,248,0.28)] bg-[#11141C] p-8">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[12px] text-[#38BDF8]">
                  Cloud Pro · Flat team plan
                </span>
                <span className="font-mono text-[12px] tabular-nums text-[#7A8296]">
                  Unlimited seats
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-[36px] font-medium leading-none tabular-nums text-[#EEF0F5]">
                  $25
                </span>
                <span className="text-[14px] text-[#7A8296]">/ month flat</span>
              </div>
              <p className="mt-3 text-[14px] leading-6 text-[#A3A9B8]">
                Managed global CDN hosting plus commercial{" "}
                <code className="font-mono text-[13px] text-[#EEF0F5]">ee/</code> unlocks for
                growing teams.
              </p>

              <ul className="mt-6 space-y-3 text-[14px] text-[#EEF0F5]">
                {[
                  "Everything in Community self-hosted",
                  "Remove Made with Guyde watermark badge",
                  "Custom domains (demos.yourdomain.com)",
                  "Voiceover narration hooks per step",
                  "Lead-capture email gate before step N",
                  "Team workspaces, RBAC, and priority support",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <Check className="h-4 w-4 shrink-0 text-[#38BDF8]" strokeWidth={1.5} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/studio"
              className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-[#EEF0F5] text-[14px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
            >
              <span>Try Studio free</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* Self-Host Quickstart */}
      <section
        id="self-host"
        className="border-t border-[rgba(238,240,245,0.08)] bg-[#07080D]/60 py-24"
      >
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Terminal className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
                <h3 className="text-[18px] font-medium text-[#EEF0F5]">
                  Self-host in one minute
                </h3>
              </div>
              <CopyButton text={dockerQuickstart} label="Copy command" />
            </div>

            <p className="mt-3 max-w-2xl text-[14px] leading-6 text-[#A3A9B8]">
              Boots with zero external dependencies using SQLite, or attach PostgreSQL with the
              included <code className="font-mono text-[13px] text-[#EEF0F5]">docker-compose.yml</code>{" "}
              and <code className="font-mono text-[13px] text-[#EEF0F5]">db/schema.postgres.sql</code>.
            </p>

            <pre className="mt-4 overflow-x-auto rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07080D] p-4 font-mono text-[13px] leading-6 text-[#EEF0F5]">
              {dockerQuickstart}
            </pre>

            <div className="mt-6 flex flex-wrap items-center gap-6 text-[13px] text-[#7A8296]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
                <span>Magic-byte upload validation and XSS-safe CTAs</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
                <span>Seeded 5-step demo ready on first boot</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[rgba(238,240,245,0.08)] bg-[#0B0D14] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-6 text-[13px] text-[#7A8296] sm:flex-row">
          <div className="flex items-center gap-3">
            <GuydeLogo size={18} />
            <span>· Open-source interactive product demos · AGPL-3.0</span>
          </div>
          <div className="flex items-center gap-6">
            <Link
              href="/studio"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Studio
            </Link>
            <Link
              href="/d/demo"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Live demo
            </Link>
            <Link
              href="/embed/demo"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              Embed player
            </Link>
            <a
              href="https://github.com/jh1nresh/guyde"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
