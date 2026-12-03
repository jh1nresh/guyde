import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { createDemo, isSlugTaken } from "@/lib/db";
import { parseAndValidateDataUrl, saveValidatedUpload } from "@/lib/uploads";
import { importCaptureSchema, slugifyTitle, validateSlug } from "@/lib/validation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Guyde-Token",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  // Capture import endpoint always requires an explicit API token (Chrome Extension or CI)
  const auth = authenticateRequest(req, { requireApiTokenOnly: true });
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: auth.error },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const parsed = importCaptureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const data = parsed.data;

  // Validate ALL screenshots before persisting any
  const validatedUploads: Array<{
    buffer: Buffer;
    ext: string;
    step: (typeof data.steps)[number];
    index: number;
  }> = [];

  for (let i = 0; i < data.steps.length; i++) {
    const step = data.steps[i];
    const check = parseAndValidateDataUrl(step.screenshotDataUrl);
    if (!check.ok) {
      return NextResponse.json(
        { error: `Step ${i + 1} screenshot invalid: ${check.error}` },
        { status: check.status, headers: CORS_HEADERS }
      );
    }
    validatedUploads.push({ buffer: check.buffer, ext: check.ext, step, index: i });
  }

  let finalSlug: string;
  if (data.slug && data.slug.trim()) {
    const slugCheck = validateSlug(data.slug);
    if (!slugCheck.ok) {
      return NextResponse.json({ error: slugCheck.error }, { status: 400, headers: CORS_HEADERS });
    }
    if (isSlugTaken(slugCheck.slug)) {
      return NextResponse.json(
        { error: `Slug "${slugCheck.slug}" is already taken.` },
        { status: 409, headers: CORS_HEADERS }
      );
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

  const savedSteps = validatedUploads.map(({ buffer, ext, step, index }) => {
    const saved = saveValidatedUpload({ buffer, ext });
    const derivedTitle =
      step.title ||
      (step.elementLabel ? `Click "${step.elementLabel}"` : `Step ${index + 1}`);
    const derivedDesc =
      step.description ||
      (step.pageUrl ? `Captured on ${step.pageUrl}` : "Click the highlighted target to continue.");

    return {
      title: derivedTitle.slice(0, 120),
      description: derivedDesc.slice(0, 500),
      image_url: saved.url,
      hotspot_x: step.hotspot_x,
      hotspot_y: step.hotspot_y,
      zoom: step.zoom,
      tooltip_placement: step.tooltip_placement,
      highlight_shape: "pulse" as const,
    };
  });

  const demo = createDemo({
    slug: finalSlug,
    title: data.title,
    description: data.description,
    accent_color: data.accent_color,
    cta_title: "Want to try this flow live?",
    cta_description: "Interactive walkthrough captured with the Guyde Chrome Extension.",
    cta_button_label: "Get Started",
    cta_url: "",
    initialSteps: savedSteps,
  });

  return NextResponse.json(
    {
      demo,
      studioUrl: `/studio/${demo.id}`,
      playerUrl: `/d/${demo.slug}`,
    },
    { status: 201, headers: CORS_HEADERS }
  );
}
