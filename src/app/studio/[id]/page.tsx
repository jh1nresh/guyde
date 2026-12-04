import { notFound } from "next/navigation";
import { getDemoByIdOrSlug, getDemoFunnelAnalytics, listDemos } from "@/lib/db";
import { getAppOrigin } from "@/lib/http";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const dynamic = "force-dynamic";

export default async function StudioDemoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const demos = listDemos();
  const activeDemo = getDemoByIdOrSlug(id);
  if (!activeDemo) notFound();

  return (
    <StudioWorkspace
      initialDemos={demos}
      initialActiveDemo={activeDemo}
      initialAnalytics={getDemoFunnelAnalytics(activeDemo.id)}
      appOrigin={getAppOrigin()}
    />
  );
}
