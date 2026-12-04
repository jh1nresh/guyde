import { NextRequest, NextResponse } from "next/server";
import { createDemo } from "@/lib/db";
import { readJsonBody, requireAuth, resolveNewSlug } from "@/lib/http";
import { parseAndValidateDataUrl, saveValidatedUpload } from "@/lib/uploads";
import { importCaptureSchema } from "@/lib/validation";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Guyde-Token",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const denied = requireAuth(req, { requireApiTokenOnly: true, headers: CORS_HEADERS });
  if (denied) return denied;

  const raw = await readJsonBody(req, CORS_HEADERS);
  if (!raw.ok) return raw.response;

  const parsed = importCaptureSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten() },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const data = parsed.data;
  const validatedUploads: Array<{ buffer: Buffer; ext: string; step: (typeof data.steps)[number]; index: number }> = [];
  for (let i = 0; i < data.steps.length; i++) {
    const check = parseAndValidateDataUrl(data.steps[i].screenshotDataUrl);
    if (!check.ok) {
      return NextResponse.json(
        { error: `Step ${i + 1} screenshot invalid: ${check.error}` },
        { status: check.status, headers: CORS_HEADERS }
      );
    }
    validatedUploads.push({ buffer: check.buffer, ext: check.ext, step: data.steps[i], index: i });
  }

  const slugRes = resolveNewSlug(data.slug, data.title, CORS_HEADERS);
  if (!slugRes.ok) return slugRes.response;

  const savedSteps = validatedUploads.map(({ buffer, ext, step, index }) => {
    const saved = saveValidatedUpload({ buffer, ext });
    const title = step.title || (step.elementLabel ? `Click "${step.elementLabel}"` : `Step ${index + 1}`);
    const description = step.description || (step.pageUrl ? `Captured on ${step.pageUrl}` : "Click the highlighted target to continue.");
    return {
      title: title.slice(0, 120),
      description: description.slice(0, 500),
      image_url: saved.url,
      hotspot_x: step.hotspot_x,
      hotspot_y: step.hotspot_y,
      zoom: step.zoom,
      tooltip_placement: step.tooltip_placement,
      highlight_shape: "pulse" as const,
    };
  });

  const demo = createDemo({
    slug: slugRes.slug,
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
    { demo, studioUrl: `/studio/${demo.id}`, playerUrl: `/d/${demo.slug}` },
    { status: 201, headers: CORS_HEADERS }
  );
}
