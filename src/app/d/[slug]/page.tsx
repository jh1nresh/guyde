import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { getDemoBySlug } from "@/lib/db";
import { getAppOrigin } from "@/lib/http";
import { DemoPlayer } from "@/components/DemoPlayer";
import { GuydeLogo } from "@/components/GuydeLogo";
import { CopyButton } from "@/components/CopyButton";

export const dynamic = "force-dynamic";

export default async function StandaloneDemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demo = getDemoBySlug(slug);
  if (!demo) notFound();

  const shareUrl = `${getAppOrigin()}/d/${demo.slug}`;
  const stepCountLabel = `${demo.steps.length} interactive ${demo.steps.length === 1 ? "step" : "steps"}`;

  return (
    <div className="min-h-dvh bg-[#0B0D14] pb-[env(safe-area-inset-bottom)] text-[#EEF0F5]">
      <header className="border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link href="/" className="rounded-md transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60">
              <GuydeLogo size={20} />
            </Link>
            <span className="hidden h-4 w-px bg-[rgba(238,240,245,0.08)] sm:inline-block" />
            <Link href="/" className="hidden items-center gap-1.5 text-[13px] text-[#A3A9B8] hover:text-[#EEF0F5] sm:inline-flex">
              <ArrowLeft className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span>Back</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <CopyButton text={shareUrl} label="Copy link" tone="ink" />
            <Link
              href={`/studio/${demo.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EEF0F5] px-3 text-[13px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Edit in Studio</span>
              <span className="sm:hidden">Edit</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
        <div className="mb-5">
          <p className="font-mono text-[12px] tabular-nums text-[#7A8296]">
            {stepCountLabel} · /d/{demo.slug}
          </p>
          <h1 className="mt-1.5 break-words text-[26px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[32px]">
            {demo.title}
          </h1>
          {demo.description && (
            <p className="mt-1.5 max-w-2xl break-words text-[14px] leading-5 text-[#A3A9B8]">{demo.description}</p>
          )}
        </div>
        <DemoPlayer demo={demo} trackAnalytics={true} tone="ink" />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141C] px-4 py-3 text-[13px] text-[#A3A9B8]">
          <span className="flex flex-wrap items-center gap-2">
            <span>Click the optical pin or press</span>
            <kbd className="guyde-keycap">←</kbd>
            <kbd className="guyde-keycap">→</kbd>
            <kbd className="guyde-keycap">Space</kbd>
            <kbd className="guyde-keycap">Esc</kbd>
            <span>to navigate</span>
          </span>
          <Link href="/studio" className="font-medium text-[#EEF0F5] hover:text-[#38BDF8]">
            Build your own demo in Guyde Studio
          </Link>
        </div>
      </main>
    </div>
  );
}
