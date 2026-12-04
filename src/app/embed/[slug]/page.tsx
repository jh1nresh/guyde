import { notFound } from "next/navigation";
import { getDemoBySlug } from "@/lib/db";
import { DemoPlayer } from "@/components/DemoPlayer";

export const dynamic = "force-dynamic";

export default async function EmbedDemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demo = getDemoBySlug(slug);
  if (!demo) notFound();

  return (
    <main className="min-h-dvh bg-[#0B0D14] p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      <DemoPlayer demo={demo} trackAnalytics={true} embedded={true} tone="ink" />
    </main>
  );
}
