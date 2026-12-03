import { notFound } from "next/navigation";
import { getDemoBySlug } from "@/lib/db";
import { DemoPlayer } from "@/components/DemoPlayer";

export const dynamic = "force-dynamic";

export default async function EmbedDemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const demo = getDemoBySlug(slug);
  if (!demo) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#0A0A0C] p-1 sm:p-2">
      <DemoPlayer demo={demo} trackAnalytics={true} embedded={true} />
    </main>
  );
}
