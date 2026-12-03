import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, generateApiToken } from "@/lib/auth";
import { createApiTokenRecord, listApiTokens } from "@/lib/db";

const createTokenSchema = z.object({
  name: z.string().trim().min(1).max(80).default("Chrome Extension"),
});

export async function GET(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }
  const tokens = listApiTokens();
  return NextResponse.json({ tokens });
}

export async function POST(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid token name." }, { status: 400 });
  }

  const { rawToken, tokenHash, tokenPrefix } = generateApiToken();
  const record = createApiTokenRecord({
    name: parsed.data.name,
    tokenHash,
    tokenPrefix,
  });

  return NextResponse.json(
    {
      token: record,
      rawToken, // Shown once at creation time
    },
    { status: 201 }
  );
}
