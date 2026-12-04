import { notFound } from "next/navigation";
import { getDemoById, getDemoBySlug, getDemoFunnelAnalytics, listDemos } from "@/lib/db";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const dynamic = "force-dynamic";

export default async function StudioDemoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const demos = listDemos();
  const activeDemo = getDemoById(id) ?? getDemoBySlug(id);
  if (!activeDemo) {
    notFound();
  }
  const analytics = getDemoFunnelAnalytics(activeDemo.id);
  const appOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL ? "https://guyde.jeezlabs.io" : "http://localhost:3103");

  return (
    <StudioWorkspace
      initialDemos={demos}
      initialActiveDemo={activeDemo}
      initialAnalytics={analytics}
      appOrigin={appOrigin}
    />
  );
}
