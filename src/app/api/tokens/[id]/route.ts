import { NextRequest, NextResponse } from "next/server";
import { deleteApiToken } from "@/lib/db";
import { requireAuth } from "@/lib/http";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;
  const { id } = await context.params;
  return deleteApiToken(id)
    ? NextResponse.json({ deleted: true, id })
    : NextResponse.json({ error: "Token not found." }, { status: 404 });
}
