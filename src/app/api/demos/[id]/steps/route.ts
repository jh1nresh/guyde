import { NextRequest, NextResponse } from "next/server";
import { createStep, reorderSteps } from "@/lib/db";
import { readJsonBody, requireAuth } from "@/lib/http";
import { createStepSchema, reorderStepsSchema, validateSafeImageUrl } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  const raw = await readJsonBody(req);
  if (!raw.ok) return raw.response;

  const parsed = createStepSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", details: parsed.error.flatten() }, { status: 400 });
  }

  const imageCheck = validateSafeImageUrl(parsed.data.image_url);
  if (!imageCheck.ok) return NextResponse.json({ error: imageCheck.error }, { status: 400 });

  const step = createStep(id, { ...parsed.data, image_url: imageCheck.url });
  return step
    ? NextResponse.json({ step }, { status: 201 })
    : NextResponse.json({ error: "Demo not found." }, { status: 404 });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  const raw = await readJsonBody(req);
  if (!raw.ok) return raw.response;

  const parsed = reorderStepsSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reorder payload.", details: parsed.error.flatten() }, { status: 400 });
  }

  const steps = reorderSteps(id, parsed.data.stepIds);
  return steps
    ? NextResponse.json({ steps })
    : NextResponse.json({ error: "Demo not found or stepIds do not match existing steps." }, { status: 400 });
}
