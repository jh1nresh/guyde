import { NextRequest, NextResponse } from "next/server";
import { ingestAnalyticsEventByTarget } from "@/lib/db";
import { readJsonBody } from "@/lib/http";
import { analyticsEventSchema } from "@/lib/validation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const raw = await readJsonBody(req, CORS_HEADERS);
  if (!raw.ok) return raw.response;

  const parsed = analyticsEventSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { demoId, slug, stepId, stepIndex, sessionId, eventType, referrer } = parsed.data;
  const event = ingestAnalyticsEventByTarget({
    demoId,
    slug,
    stepId,
    stepIndex,
    sessionId,
    eventType,
    referrer: referrer || req.headers.get("referer") || "",
    userAgent: (req.headers.get("user-agent") || "").slice(0, 200),
  });
  if (!event) {
    return NextResponse.json({ error: "Demo not found." }, { status: 404, headers: CORS_HEADERS });
  }

  return NextResponse.json({ ok: true, eventId: event.id }, { status: 201, headers: CORS_HEADERS });
}
