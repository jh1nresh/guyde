import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { createStep, getDemoById, reorderSteps } from "@/lib/db";
import {
  createStepSchema,
  reorderStepsSchema,
  validateSafeImageUrl,
} from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id } = await context.params;
  if (!getDemoById(id)) {
    return NextResponse.json({ error: "Demo not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createStepSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const imageCheck = validateSafeImageUrl(parsed.data.image_url);
  if (!imageCheck.ok) {
    return NextResponse.json({ error: imageCheck.error }, { status: 400 });
  }

  const step = createStep(id, {
    ...parsed.data,
    image_url: imageCheck.url,
  });

  return NextResponse.json({ step }, { status: 201 });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = reorderStepsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reorder payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const steps = reorderSteps(id, parsed.data.stepIds);
  if (!steps) {
    return NextResponse.json(
      { error: "Demo not found or stepIds do not match existing steps." },
      { status: 400 }
    );
  }

  return NextResponse.json({ steps });
}
