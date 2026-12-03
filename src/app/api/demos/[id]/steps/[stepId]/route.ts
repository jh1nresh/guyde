import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { deleteStep, updateStep } from "@/lib/db";
import { updateStepSchema, validateSafeImageUrl } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string; stepId: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id, stepId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateStepSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const patch = { ...parsed.data };
  if (patch.image_url !== undefined) {
    const imgCheck = validateSafeImageUrl(patch.image_url);
    if (!imgCheck.ok) {
      return NextResponse.json({ error: imgCheck.error }, { status: 400 });
    }
    patch.image_url = imgCheck.url;
  }

  const step = updateStep(id, stepId, patch);
  if (!step) {
    return NextResponse.json({ error: "Step not found." }, { status: 404 });
  }

  return NextResponse.json({ step });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id, stepId } = await context.params;
  const deleted = deleteStep(id, stepId);
  if (!deleted) {
    return NextResponse.json({ error: "Step not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, stepId });
}
