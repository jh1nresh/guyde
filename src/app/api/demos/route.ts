import { NextRequest, NextResponse } from "next/server";
import { createDemo, listDemos } from "@/lib/db";
import { readJsonBody, requireAuth, resolveNewSlug } from "@/lib/http";
import { createDemoSchema, validateSafeHttpUrl } from "@/lib/validation";

const SAMPLE_INITIAL_STEPS = [
  {
    title: "Click here to begin your walkthrough",
    description: "Click anywhere on the canvas in Studio to reposition this interactive hotspot.",
    image_url: "/samples/slide-1.svg",
    hotspot_x: 82, hotspot_y: 16, zoom: 1.0,
    tooltip_placement: "left" as const, highlight_shape: "pulse" as const,
  },
  {
    title: "Highlight key product workflows",
    description: "Enable smooth zoom-on-hotspot to draw instant focus to critical buttons and forms.",
    image_url: "/samples/slide-2.svg",
    hotspot_x: 34, hotspot_y: 44, zoom: 1.4,
    tooltip_placement: "right" as const, highlight_shape: "ring" as const,
  },
];

export async function GET() {
  return NextResponse.json({ demos: listDemos() });
}

export async function POST(req: NextRequest) {
  const denied = requireAuth(req);
  if (denied) return denied;

  const raw = await readJsonBody(req);
  if (!raw.ok) return raw.response;

  const parsed = createDemoSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const ctaCheck = validateSafeHttpUrl(data.cta_url);
  if (!ctaCheck.ok) return NextResponse.json({ error: ctaCheck.error }, { status: 400 });

  const slugRes = resolveNewSlug(data.slug, data.title);
  if (!slugRes.ok) return slugRes.response;

  const demo = createDemo({
    slug: slugRes.slug,
    title: data.title,
    description: data.description,
    accent_color: data.accent_color,
    cta_title: data.cta_title,
    cta_description: data.cta_description,
    cta_button_label: data.cta_button_label,
    cta_url: ctaCheck.url,
    initialSteps: data.use_sample_slides ? SAMPLE_INITIAL_STEPS : [],
  });
  return NextResponse.json({ demo }, { status: 201 });
}
