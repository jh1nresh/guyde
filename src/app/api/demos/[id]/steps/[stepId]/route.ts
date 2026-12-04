import { NextRequest, NextResponse } from "next/server";
import { deleteStep, updateStep } from "@/lib/db";
import { readJsonBody, requireAuth } from "@/lib/http";
import { updateStepSchema, validateSafeImageUrl } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string; stepId: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id, stepId } = await context.params;
  const raw = await readJsonBody(req);
  if (!raw.ok) return raw.response;

  const parsed = updateStepSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", details: parsed.error.flatten() }, { status: 400 });
  }

  const patch = { ...parsed.data };
  if (patch.image_url !== undefined) {
    const imgCheck = validateSafeImageUrl(patch.image_url);
    if (!imgCheck.ok) return NextResponse.json({ error: imgCheck.error }, { status: 400 });
    patch.image_url = imgCheck.url;
  }

  const step = updateStep(id, stepId, patch);
  return step
    ? NextResponse.json({ step })
    : NextResponse.json({ error: "Step not found." }, { status: 404 });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id, stepId } = await context.params;
  return deleteStep(id, stepId)
    ? NextResponse.json({ deleted: true, stepId })
    : NextResponse.json({ error: "Step not found." }, { status: 404 });
}
