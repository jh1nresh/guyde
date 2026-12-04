import { NextRequest, NextResponse } from "next/server";
import { getDemoBySlug, getDemoFunnelAnalytics } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const analytics =
    getDemoFunnelAnalytics(id) ??
    (() => {
      const bySlug = getDemoBySlug(id);
      return bySlug ? getDemoFunnelAnalytics(bySlug.id) : null;
    })();
  return analytics
    ? NextResponse.json({ analytics })
    : NextResponse.json({ error: "Demo not found." }, { status: 404 });
}
