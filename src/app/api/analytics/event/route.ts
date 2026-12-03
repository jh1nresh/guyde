import { NextRequest, NextResponse } from "next/server";
import { getDemoById, getDemoBySlug, recordAnalyticsEvent } from "@/lib/db";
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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const parsed = analyticsEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { demoId, slug, stepId, stepIndex, sessionId, eventType, referrer } = parsed.data;
  const demo = demoId ? getDemoById(demoId) : slug ? getDemoBySlug(slug) : null;
  if (!demo) {
    return NextResponse.json(
      { error: "Demo not found." },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  // Ensure stepId belongs to this demo if provided
  let validStepId: string | null = null;
  if (stepId) {
    const match = demo.steps.find((s) => s.id === stepId);
    validStepId = match ? match.id : null;
  }

  const event = recordAnalyticsEvent({
    demoId: demo.id,
    stepId: validStepId,
    stepIndex: Math.min(Math.max(0, stepIndex), Math.max(0, demo.steps.length - 1)),
    sessionId,
    eventType,
    referrer: referrer || req.headers.get("referer") || "",
    userAgent: (req.headers.get("user-agent") || "").slice(0, 200),
  });

  return NextResponse.json({ ok: true, eventId: event.id }, { status: 201, headers: CORS_HEADERS });
}
