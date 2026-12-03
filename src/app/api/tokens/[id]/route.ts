import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { deleteApiToken } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = deleteApiToken(id);
  if (!deleted) {
    return NextResponse.json({ error: "Token not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id });
}
