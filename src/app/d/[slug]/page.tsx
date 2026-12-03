import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Layers } from "lucide-react";
import { getDemoBySlug } from "@/lib/db";
import { DemoPlayer } from "@/components/DemoPlayer";
import { GuydeLogo } from "@/components/GuydeLogo";
import { CopyButton } from "@/components/CopyButton";

export const dynamic = "force-dynamic";

export default async function StandaloneDemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const demo = getDemoBySlug(slug);
  if (!demo) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3103";
  const shareUrl = `${baseUrl}/d/${demo.slug}`;

  return (
    <div className="min-h-screen bg-[#0A0A0C] bg-studio-grid text-[#F5F5F7]">
      <header className="border-b border-white/[0.07] bg-[#0A0A0C]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-4">
            <Link href="/" className="transition hover:opacity-90">
              <GuydeLogo size={24} />
            </Link>
            <span className="h-4 w-px bg-white/10" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#9A9AA8] transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <CopyButton text={shareUrl} label="Copy Share Link" />
            <Link
              href={`/studio/${demo.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white transition hover:border-white/25 hover:bg-white/[0.1]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#FF5A36]" />
              Edit in Studio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-[#A2A2B2]">
              <Layers className="h-3 w-3 text-[#FF5A36]" />
              {demo.steps.length} interactive steps · /d/{demo.slug}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {demo.title}
            </h1>
            {demo.description && (
              <p className="mt-1.5 max-w-2xl text-sm text-[#9A9AA8]">{demo.description}</p>
            )}
          </div>
        </div>

        <DemoPlayer demo={demo} trackAnalytics={true} />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#111116]/80 px-4 py-3 text-xs text-[#8D8D9E]">
          <span>
            Tip: Click the pulsing hotspot or press <kbd className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white">→</kbd> /{" "}
            <kbd className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white">Space</kbd> to step through.
          </span>
          <Link href="/studio" className="font-medium text-[#FF5A36] hover:underline">
            Build your own free demo in Guyde Studio →
          </Link>
        </div>
      </main>
    </div>
  );
}
