import Link from "next/link";
import { ArrowRight, BarChart3, Check, Chrome, Code2, Crosshair, Database, ExternalLink, Layers, Play, ShieldCheck, Terminal, X } from "lucide-react";
import { getDemoBySlug, listDemos } from "@/lib/db";
import { DemoPlayer } from "@/components/DemoPlayer";
import { GuydeLogo } from "@/components/GuydeLogo";
import { CopyButton } from "@/components/CopyButton";

export const dynamic = "force-dynamic";

const NAV = [["#live-demo", "Live demo"], ["#features", "Capabilities"], ["#compare", "Compare"], ["#pricing", "Pricing"], ["#self-host", "Self-host"]] as const;

const CAPABILITIES = [
  { span: "md:col-span-7", icon: Crosshair, meta: "1.0x – 3.0x optical zoom", title: "Click-to-place hotspot and zoom studio", body: "Upload PNG, JPEG, or WebP captures, click or drag directly on the canvas to pin exact (x%, y%) coordinates, dial in smooth camera zoom, and auto-anchor sharp unscaled tooltips." },
  { span: "md:col-span-5", icon: Chrome, meta: "Manifest V3", title: "Chrome extension capture", body: "Included in /extension. Record click coordinates, element labels, and visible tab screenshots step by step, then import via /api/demos/import-capture." },
  { span: "md:col-span-5", icon: BarChart3, meta: "SQLite / Postgres", title: "Step-by-step funnel analytics", body: "Track unique demo views, per-step retention, exact drop-off step, completions, and end-card CTA clicks without third-party scripts or SaaS lock-in." },
  { span: "md:col-span-7", icon: Code2, meta: "/embed.js", title: "Embed anywhere with /embed.js or iframe", body: "Drop a responsive <iframe>, auto-resizing embed.js snippet, or programmatic window.Guyde.openModal() tour into any docs or marketing page." },
];

const COMPARE_COLS = [
  { name: "Guyde OSS", sub: "Self-hosted", hi: false, accent: false },
  { name: "Guyde Cloud Pro", sub: "$25 / mo flat", hi: true, accent: true },
  { name: "Supademo", sub: "$36 / seat / mo", hi: false, accent: false },
  { name: "Arcade", sub: "$42 / seat / mo", hi: false, accent: false },
  { name: "Navattic", sub: "$500 / mo", hi: false, accent: false },
];

const COMPARE_ROWS: Array<[string, Array<string | boolean>]> = [
  ["Pricing model", ["$0 / forever (AGPL-3.0)", "$25 / mo flat", "$36 / seat / mo", "$42 / seat / mo", "$500 / mo+"]],
  ["5-seat team annual cost", ["$0 / yr", "$300 / yr", "$2,160 / yr", "$2,520 / yr", "$6,000+ / yr"]],
  ["Interactive hotspot and zoom studio", [true, true, true, true, true]],
  ["Manifest V3 Chrome capture", [true, true, true, true, true]],
  ["Self-host with SQLite or Postgres", [true, true, false, false, false]],
  ["Own raw funnel analytics", [true, true, false, false, false]],
  ["Remove watermark and custom domains", ["ee/ license", true, "Paid tier", "Paid tier", true]],
];

const PRICING = [
  {
    tag: "Community · AGPL-3.0", tagCls: "text-[#7A8296]", border: "border-[rgba(238,240,245,0.08)]",
    right: <Database className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />, price: "$0", unit: "/ forever",
    desc: "Zero-config SQLite or Docker Compose with PostgreSQL on your own infrastructure.",
    checkCls: "text-[#4CC38A]", itemCls: "text-[#A3A9B8]", cta: "Launch local Studio",
    ctaCls: "border border-[rgba(238,240,245,0.12)] bg-[#1A1E28] text-[#EEF0F5] hover:border-[rgba(238,240,245,0.2)] hover:bg-[#222736]",
    items: ["Unlimited interactive demos and steps", "Visual hotspot and pan-and-zoom Studio editor", "Manifest V3 Chrome extension capture", "Responsive /embed.js and iframe player", "Step drop-off funnel analytics in your database", "Subtle Made with Guyde player badge"],
  },
  {
    tag: "Cloud Pro · Flat team plan", tagCls: "text-[#38BDF8]", border: "border-[rgba(56,189,248,0.28)]",
    right: <span className="font-mono text-[12px] tabular-nums text-[#7A8296]">Unlimited seats</span>, price: "$25", unit: "/ month flat",
    desc: "Managed global CDN hosting plus commercial ee/ unlocks for growing teams.",
    checkCls: "text-[#38BDF8]", itemCls: "text-[#EEF0F5]", cta: "Try Studio free",
    ctaCls: "bg-[#EEF0F5] text-[#07080D] hover:bg-white",
    items: ["Everything in Community self-hosted", "Remove Made with Guyde watermark badge", "Custom domains (demos.yourdomain.com)", "Voiceover narration hooks per step", "Lead-capture email gate before step N", "Team workspaces, RBAC, and priority support"],
  },
];

const DOCKER_CMD = `git clone https://github.com/jh1nresh/guyde.git && cd guyde\ndocker compose up -d\n# Studio & Player live at http://localhost:3103`;

function renderCell(val: string | boolean, hi = false) {
  if (typeof val === "boolean") {
    return val
      ? <Check className={`mx-auto h-4 w-4 ${hi ? "text-[#4CC38A]" : "text-[#7A8296]"}`} strokeWidth={1.5} />
      : <X className="mx-auto h-4 w-4 text-[#7A8296]/50" strokeWidth={1.5} />;
  }
  return <span className={`font-mono text-[13px] tabular-nums ${hi ? "font-medium text-[#EEF0F5]" : "text-[#A3A9B8]"}`}>{val}</span>;
}

export default function LandingPage() {
  const flagshipDemo = getDemoBySlug("demo") ?? (() => { const f = listDemos()[0]; return f ? getDemoBySlug(f.slug) : null; })();

  return (
    <div className="min-h-dvh bg-[#0B0D14] text-[#EEF0F5]">
      <header className="sticky top-0 z-40 border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="rounded-md hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60"><GuydeLogo size={20} /></Link>
          <nav className="hidden items-center gap-6 text-[14px] text-[#A3A9B8] md:flex">
            {NAV.map(([href, label]) => <a key={href} href={href} className="rounded hover:text-[#EEF0F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60">{label}</a>)}
          </nav>
          <div className="flex items-center gap-4 sm:gap-5">
            <a href="https://github.com/jh1nresh/guyde" target="_blank" rel="noopener noreferrer" className="hidden text-[14px] text-[#A3A9B8] hover:text-[#EEF0F5] sm:inline">GitHub</a>
            <Link href="/studio" className="inline-flex h-[34px] items-center rounded-[8px] bg-[#EEF0F5] px-4 text-[13px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60">Open Studio</Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[540px] select-none overflow-hidden sm:h-[580px]">
          <div className="relative mx-auto h-full max-w-[1440px]">
            <div className="absolute right-0 top-2 h-[540px] w-full max-w-[1000px] sm:top-4 sm:h-[560px] lg:right-6">
              <img src="/images/hero-scene.jpg" alt="Three stepped dark frosted-glass browser frames connected by an optical sky-blue hotspot step path and click cursor" width={1376} height={768} fetchPriority="high" className="h-full w-full object-cover object-right opacity-20 md:opacity-45 lg:object-center lg:opacity-100" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, #0B0D14 0%, rgba(11,13,20,0.92) 20%, rgba(11,13,20,0) 43%)" }} />
              <div className="absolute inset-0" style={{ background: "linear-gradient(270deg, #0B0D14 0%, rgba(11,13,20,0) 7%)" }} />
              <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #0B0D14 0%, rgba(11,13,20,0) 10%, rgba(11,13,20,0) 88%, #0B0D14 100%)" }} />
            </div>
          </div>
        </div>

        <div className="relative mx-auto max-w-[1200px] px-4 pb-20 pt-20 sm:px-6 sm:pt-28">
          <div className="guyde-enter max-w-[620px] text-left">
            <h1 className="text-[38px] font-medium leading-[1.06] tracking-[-0.03em] sm:text-[60px]">Interactive product demos without the $42/seat tax</h1>
            <p className="mt-6 max-w-[36rem] text-[17px] leading-[27px] text-[#A3A9B8] sm:text-[18px] sm:leading-[28px]">
              Capture live browser clicks with our Manifest V3 Chrome extension, compose smooth pan-and-zoom hotspot steps in Studio, embed with one snippet, and keep every step-funnel event in SQLite or Postgres.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/studio" className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#EEF0F5] px-5 text-[14px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60">
                <span>Open Visual Studio</span><ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link href="/d/demo" className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-[rgba(238,240,245,0.12)] bg-[#1A1E28]/90 px-5 text-[14px] font-medium text-[#EEF0F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-[rgba(238,240,245,0.22)] hover:bg-[#222736] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60">
                <Play className="h-4 w-4 text-[#A3A9B8]" strokeWidth={1.5} /><span>Standalone player</span>
              </Link>
            </div>
          </div>

          <div id="live-demo" className="mt-14 sm:mt-20">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-[#A3A9B8]">
                <span className="font-medium text-[#EEF0F5]">Interactive walkthrough</span>
                <span className="text-[#7A8296]">·</span>
                <span className="text-[#7A8296]">Click the optical pin or step with</span>
                <span className="inline-flex items-center gap-1"><kbd className="guyde-keycap">←</kbd><kbd className="guyde-keycap">→</kbd><kbd className="guyde-keycap">Esc</kbd></span>
              </div>
              <Link href="/studio" className="inline-flex items-center gap-1.5 text-[13px] text-[#A3A9B8] hover:text-[#EEF0F5]">
                <span>Edit this demo in Studio</span><ExternalLink className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              </Link>
            </div>
            {flagshipDemo && <DemoPlayer demo={flagshipDemo} trackAnalytics={true} tone="ink" />}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 sm:py-24">
        <div className="mb-12 max-w-2xl">
          <p className="text-[13px] text-[#7A8296]">Built for product and DevRel teams</p>
          <h2 className="mt-3 text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[36px]">Everything you pay $2,500/yr for, in one self-hosted Next.js app</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-12">
          {CAPABILITIES.map(({ span, icon: Icon, meta, title, body }) => (
            <div key={title} className={`rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 ${span}`}>
              <div className="flex items-center justify-between">
                <Icon className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
                <span className="font-mono text-[12px] tabular-nums text-[#7A8296]">{meta}</span>
              </div>
              <h3 className="mt-5 text-[16px] font-medium leading-6">{title}</h3>
              <p className="mt-2 max-w-xl text-[14px] leading-6 text-[#A3A9B8]">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="compare" className="border-y border-[rgba(238,240,245,0.08)] bg-[#07080D]/60 py-20 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-[13px] text-[#7A8296]">Transparent comparison</p>
              <h2 className="mt-3 text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[36px]">Guyde vs Supademo, Arcade, and Navattic</h2>
            </div>
            <p className="max-w-md text-[14px] leading-6 text-[#A3A9B8]">Why pay $2,160–$6,000 per year per team just to show clickable product screenshots on your homepage</p>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C]">
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[rgba(238,240,245,0.08)] bg-[#1A1E28]/50">
                  <th className="px-6 py-4 font-medium text-[#A3A9B8]">Capability</th>
                  {COMPARE_COLS.map((c) => (
                    <th key={c.name} className={`px-4 py-4 text-center ${c.hi ? "bg-[#1A1E28]/70 font-medium text-[#EEF0F5]" : "font-normal text-[#A3A9B8]"}`}>
                      {c.name}
                      <span className={`mt-1 block font-mono text-[12px] font-normal tabular-nums ${c.accent ? "text-[#38BDF8]" : "text-[#7A8296]"}`}>{c.sub}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(238,240,245,0.08)]">
                {COMPARE_ROWS.map(([feature, cells]) => (
                  <tr key={feature} className="transition-colors duration-150 hover:bg-[rgba(238,240,245,0.02)]">
                    <td className="px-6 py-4">{feature}</td>
                    {cells.map((v, i) => <td key={i} className={`px-4 py-4 text-center ${i === 1 ? "bg-[#1A1E28]/40" : ""}`}>{renderCell(v, i < 2)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 sm:py-24">
        <div className="mb-12 max-w-2xl">
          <p className="text-[13px] text-[#7A8296]">Open-core pricing</p>
          <h2 className="mt-3 text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[36px]">Free to self-host forever, flat-rate Cloud Pro</h2>
          <p className="mt-3 text-[15px] leading-6 text-[#A3A9B8]">No per-seat multipliers. Pay one flat workspace price only when you want managed hosting and commercial Pro unlocks.</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {PRICING.map((t) => (
            <div key={t.tag} className={`flex flex-col justify-between rounded-2xl border ${t.border} bg-[#11141C] p-8`}>
              <div>
                <div className="flex items-center justify-between"><span className={`font-mono text-[12px] ${t.tagCls}`}>{t.tag}</span>{t.right}</div>
                <div className="mt-4 flex items-baseline gap-2"><span className="text-[36px] font-medium leading-none tabular-nums">{t.price}</span><span className="text-[14px] text-[#7A8296]">{t.unit}</span></div>
                <p className="mt-3 text-[14px] leading-6 text-[#A3A9B8]">{t.desc}</p>
                <ul className={`mt-6 space-y-3 text-[14px] ${t.itemCls}`}>
                  {t.items.map((item) => <li key={item} className="flex items-center gap-3"><Check className={`h-4 w-4 shrink-0 ${t.checkCls}`} strokeWidth={1.5} /><span>{item}</span></li>)}
                </ul>
              </div>
              <Link href="/studio" className={`mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] text-[14px] font-medium active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${t.ctaCls}`}>
                <span>{t.cta}</span><ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section id="self-host" className="border-t border-[rgba(238,240,245,0.08)] bg-[#07080D]/60 py-20 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="rounded-2xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3"><Terminal className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} /><h3 className="text-[18px] font-medium">Self-host in one minute</h3></div>
              <CopyButton text={DOCKER_CMD} label="Copy command" />
            </div>
            <p className="mt-3 max-w-2xl text-[14px] leading-6 text-[#A3A9B8]">Boots with zero external dependencies using SQLite, or attach PostgreSQL with <code className="font-mono text-[13px] text-[#EEF0F5]">docker-compose.yml</code> and <code className="font-mono text-[13px] text-[#EEF0F5]">db/schema.postgres.sql</code>.</p>
            <pre className="mt-4 overflow-x-auto rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#07080D] p-4 font-mono text-[13px] leading-6">{DOCKER_CMD}</pre>
            <div className="mt-6 flex flex-wrap items-center gap-6 text-[13px] text-[#7A8296]">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4" strokeWidth={1.5} />Magic-byte upload validation and XSS-safe CTAs</span>
              <span className="inline-flex items-center gap-2"><Layers className="h-4 w-4" strokeWidth={1.5} />Seeded 5-step demo ready on first boot</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[rgba(238,240,245,0.08)] bg-[#0B0D14] py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 text-[13px] text-[#7A8296] sm:flex-row sm:px-6">
          <div className="flex items-center gap-3"><GuydeLogo size={18} /><span>· Open-source interactive product demos · AGPL-3.0</span></div>
          <div className="flex items-center gap-6">
            <Link href="/studio" className="hover:text-[#EEF0F5]">Studio</Link>
            <Link href="/d/demo" className="hover:text-[#EEF0F5]">Live demo</Link>
            <Link href="/embed/demo" className="hover:text-[#EEF0F5]">Embed player</Link>
            <a href="https://github.com/jh1nresh/guyde" target="_blank" rel="noopener noreferrer" className="hover:text-[#EEF0F5]">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
