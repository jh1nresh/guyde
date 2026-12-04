import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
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

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL ? "https://guyde.jeezlabs.io" : "http://localhost:3103");
  const shareUrl = `${baseUrl}/d/${demo.slug}`;

  return (
    <div className="min-h-screen bg-[#0B0D14] text-[#EEF0F5]">
      <header className="border-b border-[rgba(238,240,245,0.08)] bg-[#0B0D14]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="transition-opacity duration-150 hover:opacity-85"
            >
              <GuydeLogo size={20} />
            </Link>
            <span className="h-4 w-px bg-[rgba(238,240,245,0.08)]" />
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[13px] text-[#A3A9B8] transition-colors duration-150 hover:text-[#EEF0F5]"
            >
              <ArrowLeft className="h-4 w-4 text-[#7A8296]" strokeWidth={1.5} />
              <span>Back</span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <CopyButton text={shareUrl} label="Copy share link" tone="ink" />
            <Link
              href={`/studio/${demo.id}`}
              className="inline-flex h-8 items-center gap-2 rounded-lg bg-[#EEF0F5] px-3 text-[13px] font-medium text-[#07080D] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
            >
              <Pencil className="h-4 w-4" strokeWidth={1.5} />
              <span>Edit in Studio</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1000px] px-6 py-8">
        <div className="mb-5">
          <p className="font-mono text-[12px] tabular-nums text-[#7A8296]">
            {demo.steps.length} interactive steps · /d/{demo.slug}
          </p>
          <h1 className="mt-1.5 text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-[#EEF0F5] sm:text-[32px]">
            {demo.title}
          </h1>
          {demo.description && (
            <p className="mt-1.5 max-w-2xl text-[14px] leading-5 text-[#A3A9B8]">
              {demo.description}
            </p>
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
          <Link
            href="/studio"
            className="font-medium text-[#EEF0F5] transition-colors duration-150 hover:text-[#38BDF8]"
          >
            Build your own demo in Guyde Studio
          </Link>
        </div>
      </main>
    </div>
  );
}
