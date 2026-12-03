import { NextRequest, NextResponse } from "next/server";
import { getDemoById, getDemoBySlug, getDemoFunnelAnalytics } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const demo = getDemoById(id) ?? getDemoBySlug(id);
  if (!demo) {
    return NextResponse.json({ error: "Demo not found." }, { status: 404 });
  }
  const analytics = getDemoFunnelAnalytics(demo.id);
  return NextResponse.json({ analytics });
}
