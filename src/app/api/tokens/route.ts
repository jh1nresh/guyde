import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateApiToken } from "@/lib/auth";
import { createApiTokenRecord, listApiTokens } from "@/lib/db";
import { requireAuth } from "@/lib/http";

const createTokenSchema = z.object({
  name: z.string().trim().min(1).max(80).default("Chrome Extension"),
});

export async function GET(req: NextRequest) {
  const denied = requireAuth(req);
  if (denied) return denied;
  return NextResponse.json({ tokens: listApiTokens() });
}

export async function POST(req: NextRequest) {
  const denied = requireAuth(req);
  if (denied) return denied;

  let body: unknown = {};
  try { body = await req.json(); } catch { body = {}; }

  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid token name." }, { status: 400 });

  const { rawToken, tokenHash, tokenPrefix } = generateApiToken();
  const token = createApiTokenRecord({ name: parsed.data.name, tokenHash, tokenPrefix });
  return NextResponse.json({ token, rawToken }, { status: 201 });
}
