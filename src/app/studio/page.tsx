import { getDemoById, getDemoFunnelAnalytics, listDemos } from "@/lib/db";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const dynamic = "force-dynamic";

export default function StudioHomePage() {
  const demos = listDemos();
  const activeDemo = demos[0] ? getDemoById(demos[0].id) : null;
  const analytics = activeDemo ? getDemoFunnelAnalytics(activeDemo.id) : null;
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
