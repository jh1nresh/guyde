import { NextRequest, NextResponse } from "next/server";
import { deleteDemo, getDemoById, getDemoByIdOrSlug, isSlugTaken, updateDemo } from "@/lib/db";
import { readJsonBody, requireAuth } from "@/lib/http";
import { updateDemoSchema, validateSafeHttpUrl, validateSlug } from "@/lib/validation";
import { canRemoveWatermark } from "@ee/index";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const demo = getDemoByIdOrSlug(id);
  return demo
    ? NextResponse.json({ demo })
    : NextResponse.json({ error: "Demo not found." }, { status: 404 });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  const existing = getDemoById(id);
  if (!existing) return NextResponse.json({ error: "Demo not found." }, { status: 404 });

  const raw = await readJsonBody(req);
  if (!raw.ok) return raw.response;

  const parsed = updateDemoSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const patch: Parameters<typeof updateDemo>[1] = {
    title: data.title, description: data.description, accent_color: data.accent_color,
    cta_title: data.cta_title, cta_description: data.cta_description,
    cta_button_label: data.cta_button_label, is_published: data.is_published,
  };

  if (data.slug !== undefined) {
    const slugCheck = validateSlug(data.slug);
    if (!slugCheck.ok) return NextResponse.json({ error: slugCheck.error }, { status: 400 });
    if (isSlugTaken(slugCheck.slug, existing.id)) {
      return NextResponse.json({ error: `Slug "${slugCheck.slug}" is already taken.` }, { status: 409 });
    }
    patch.slug = slugCheck.slug;
  }

  if (data.cta_url !== undefined) {
    const ctaCheck = validateSafeHttpUrl(data.cta_url);
    if (!ctaCheck.ok) return NextResponse.json({ error: ctaCheck.error }, { status: 400 });
    patch.cta_url = ctaCheck.url;
  }

  if (data.show_watermark !== undefined) {
    if (data.show_watermark === false && !canRemoveWatermark()) {
      return NextResponse.json(
        { error: "Removing the 'Made with Guyde' badge requires Guyde Cloud Pro ($25/mo) or an Enterprise license (GUYDE_LICENSE_KEY)." },
        { status: 403 }
      );
    }
    patch.show_watermark = data.show_watermark;
  }

  return NextResponse.json({ demo: updateDemo(existing.id, patch) });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  return deleteDemo(id)
    ? NextResponse.json({ deleted: true, id })
    : NextResponse.json({ error: "Demo not found." }, { status: 404 });
}
