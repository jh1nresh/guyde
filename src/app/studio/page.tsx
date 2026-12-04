import { getDemoById, getDemoFunnelAnalytics, listDemos } from "@/lib/db";
import { getAppOrigin } from "@/lib/http";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const dynamic = "force-dynamic";

export default function StudioHomePage() {
  const demos = listDemos();
  const activeDemo = demos[0] ? getDemoById(demos[0].id) : null;
  const analytics = activeDemo ? getDemoFunnelAnalytics(activeDemo.id) : null;

  return (
    <StudioWorkspace
      initialDemos={demos}
      initialActiveDemo={activeDemo}
      initialAnalytics={analytics}
      appOrigin={getAppOrigin()}
    />
  );
}
