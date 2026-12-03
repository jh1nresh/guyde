import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { createDemo, isSlugTaken, listDemos } from "@/lib/db";
import {
  createDemoSchema,
  slugifyTitle,
  validateSafeHttpUrl,
  validateSlug,
} from "@/lib/validation";

export async function GET() {
  const demos = listDemos();
  return NextResponse.json({ demos });
}

export async function POST(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createDemoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Validate CTA URL (blocks javascript:, data:, etc.)
  const ctaCheck = validateSafeHttpUrl(data.cta_url);
  if (!ctaCheck.ok) {
    return NextResponse.json({ error: ctaCheck.error }, { status: 400 });
  }

  // Validate or derive slug
  let finalSlug: string;
  if (data.slug && data.slug.trim().length > 0) {
    const slugCheck = validateSlug(data.slug);
    if (!slugCheck.ok) {
      return NextResponse.json({ error: slugCheck.error }, { status: 400 });
    }
    if (isSlugTaken(slugCheck.slug)) {
      return NextResponse.json({ error: `Slug "${slugCheck.slug}" is already taken.` }, { status: 409 });
    }
    finalSlug = slugCheck.slug;
  } else {
    const base = slugifyTitle(data.title);
    let candidate = base;
    let suffix = 2;
    while (isSlugTaken(candidate)) {
      candidate = `${base.slice(0, 56)}-${suffix++}`;
    }
    finalSlug = candidate;
  }

  const initialSteps = data.use_sample_slides
    ? [
        {
          title: "Click here to begin your walkthrough",
          description: "Click anywhere on the canvas in Studio to reposition this interactive hotspot.",
          image_url: "/samples/slide-1.svg",
          hotspot_x: 82,
          hotspot_y: 16,
          zoom: 1.0,
          tooltip_placement: "left" as const,
          highlight_shape: "pulse" as const,
        },
        {
          title: "Highlight key product workflows",
          description: "Enable smooth zoom-on-hotspot to draw instant focus to critical buttons and forms.",
          image_url: "/samples/slide-2.svg",
          hotspot_x: 34,
          hotspot_y: 44,
          zoom: 1.4,
          tooltip_placement: "right" as const,
          highlight_shape: "ring" as const,
        },
      ]
    : [];

  const demo = createDemo({
    slug: finalSlug,
    title: data.title,
    description: data.description,
    accent_color: data.accent_color,
    cta_title: data.cta_title,
    cta_description: data.cta_description,
    cta_button_label: data.cta_button_label,
    cta_url: ctaCheck.url,
    initialSteps,
  });

  return NextResponse.json({ demo }, { status: 201 });
}
