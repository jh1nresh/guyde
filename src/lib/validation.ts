import { z } from "zod";
import type { HighlightShape, TooltipPlacement } from "./types";

export const RESERVED_SLUGS = new Set([
  "api", "studio", "embed", "d", "_next", "uploads",
  "samples", "login", "logout", "health", "embed.js", "favicon.ico",
]);

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function clampHotspotCoord(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1.0;
  return Math.round(Math.min(3.0, Math.max(1.0, value)) * 100) / 100;
}

export function validateSlug(raw: string): { ok: true; slug: string } | { ok: false; error: string } {
  const s = raw.trim().toLowerCase();
  if (s.length < 2 || s.length > 64) {
    return { ok: false, error: "Slug must be between 2 and 64 characters." };
  }
  if (!SLUG_REGEX.test(s)) {
    return { ok: false, error: "Slug must contain only lowercase letters, numbers, and single hyphens." };
  }
  if (s.includes("--")) return { ok: false, error: "Slug cannot contain consecutive hyphens." };
  if (RESERVED_SLUGS.has(s)) return { ok: false, error: `Slug "${s}" is reserved.` };
  return { ok: true, slug: s };
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48)
    .replace(/-+$/, "");
  const candidate = base.length >= 2 ? base : "product-demo";
  return RESERVED_SLUGS.has(candidate) ? `${candidate}-tour` : candidate;
}

export function validateSafeHttpUrl(
  raw: string | null | undefined
): { ok: true; url: string } | { ok: false; error: string } {
  if (raw == null) return { ok: true, url: "" };
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, url: "" };
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return { ok: false, error: "URL contains invalid control characters." };
  }
  if (trimmed.startsWith("//")) {
    return { ok: false, error: "Protocol-relative URLs are not allowed." };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "CTA URL must be a valid http:// or https:// URL." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: `Disallowed URL protocol "${parsed.protocol}". Only http: and https: are permitted.` };
  }
  if (!parsed.hostname) return { ok: false, error: "URL must include a hostname." };
  return { ok: true, url: parsed.toString() };
}

export function validateSafeImageUrl(
  raw: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Image URL is required." };
  if (/[\u0000-\u001f\u007f]/.test(trimmed) || trimmed.includes("..") || trimmed.includes("\\")) {
    return { ok: false, error: "Invalid characters or path traversal in image URL." };
  }
  if (
    /^\/samples\/[a-zA-Z0-9._-]+\.(svg|png|jpg|jpeg|webp)$/.test(trimmed) ||
    /^\/api\/uploads\/[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(trimmed)
  ) {
    return { ok: true, url: trimmed };
  }
  const external = validateSafeHttpUrl(trimmed);
  return external.ok
    ? external
    : { ok: false, error: "Image URL must be an uploaded asset, sample slide, or valid http(s) URL." };
}

/** Pure camera pan/zoom & viewport-clamped tooltip layout geometry. */
export function computeCameraTransform(hx: number, hy: number, zoom: number) {
  const z = clampZoom(zoom);
  const x = clampHotspotCoord(hx);
  const y = clampHotspotCoord(hy);
  if (z <= 1.001) return { tx: 0, ty: 0, zoom: 1, viewX: x, viewY: y };
  const minOffset = 100 * (1 - z);
  const tx = Math.min(0, Math.max(minOffset, 50 - x * z));
  const ty = Math.min(0, Math.max(minOffset, 50 - y * z));
  return { tx, ty, zoom: z, viewX: tx + x * z, viewY: ty + y * z };
}

/**
 * Computes guaranteed in-bounds tooltip box percentages (leftPct, topPct) and origin
 * for a 16:10 stage so tooltips NEVER clip off-screen even at (0%,0%) or (100%,100%).
 */
export function computeSafeTooltipBox(
  viewX: number,
  viewY: number,
  requested: TooltipPlacement = "auto",
  boxWidthPct = 34,
  boxHeightPct = 34
): {
  placement: Exclude<TooltipPlacement, "auto">;
  leftPct: number;
  topPct: number;
  origin: string;
} {
  const vx = clampHotspotCoord(viewX);
  const vy = clampHotspotCoord(viewY);
  const padX = 2.5;
  const padY = 3.5;
  const gapX = 3.5;
  const gapY = 5;
  const w = Math.min(92, Math.max(10, boxWidthPct));
  const h = Math.min(90, Math.max(10, boxHeightPct));

  let side: Exclude<TooltipPlacement, "auto">;
  if (requested === "auto") {
    if (vx >= w + gapX + padX) side = "left";
    else if (100 - vx >= w + gapX + padX) side = "right";
    else if (vy >= h + gapY + padY) side = "top";
    else side = "bottom";
  } else {
    side = requested;
    if (side === "left" && vx < w + gapX + padX && 100 - vx >= w + gapX + padX) side = "right";
    else if (side === "right" && 100 - vx < w + gapX + padX && vx >= w + gapX + padX) side = "left";
    else if (side === "top" && vy < h + gapY + padY && 100 - vy >= h + gapY + padY) side = "bottom";
    else if (side === "bottom" && 100 - vy < h + gapY + padY && vy >= h + gapY + padY) side = "top";
  }

  let left = side === "left" ? vx - gapX - w : side === "right" ? vx + gapX : vx - w / 2;
  let top = side === "top" ? vy - gapY - h : side === "bottom" ? vy + gapY : vy - h / 2;

  left = Math.min(100 - padX - w, Math.max(padX, left));
  top = Math.min(100 - padY - h, Math.max(padY, top));

  const origin =
    side === "left" ? "right center" : side === "right" ? "left center" : side === "top" ? "center bottom" : "center top";

  return {
    placement: side,
    leftPct: Math.round(left * 100) / 100,
    topPct: Math.round(top * 100) / 100,
    origin,
  };
}

const tooltipPlacementSchema = z.enum(["auto", "top", "bottom", "left", "right"] satisfies [
  TooltipPlacement,
  ...TooltipPlacement[],
]);
const highlightShapeSchema = z.enum(["pulse", "ring", "beacon"] satisfies [
  HighlightShape,
  ...HighlightShape[],
]);
const hexColor = z.string().trim().regex(HEX_COLOR_REGEX, "Invalid hex color");

export const createDemoSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(500).optional().default(""),
  accent_color: hexColor.optional().default("#38BDF8"),
  cta_title: z.string().trim().max(120).optional().default("Ready to try it yourself?"),
  cta_description: z.string().trim().max(300).optional().default("Launch your own interactive walkthrough in minutes."),
  cta_button_label: z.string().trim().max(60).optional().default("Start Free"),
  cta_url: z.string().trim().max(500).optional().default(""),
  use_sample_slides: z.boolean().optional().default(true),
});

export const updateDemoSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(500).optional(),
  accent_color: hexColor.optional(),
  show_watermark: z.boolean().optional(),
  cta_title: z.string().trim().max(120).optional(),
  cta_description: z.string().trim().max(300).optional(),
  cta_button_label: z.string().trim().max(60).optional(),
  cta_url: z.string().trim().max(500).optional(),
  is_published: z.boolean().optional(),
});

export const createStepSchema = z.object({
  title: z.string().trim().min(1, "Step title is required").max(120),
  description: z.string().trim().max(500).optional().default(""),
  image_url: z.string().trim().min(1),
  hotspot_x: z.number().finite().transform(clampHotspotCoord).optional().default(50),
  hotspot_y: z.number().finite().transform(clampHotspotCoord).optional().default(50),
  zoom: z.number().finite().transform(clampZoom).optional().default(1.0),
  tooltip_placement: tooltipPlacementSchema.optional().default("auto"),
  highlight_shape: highlightShapeSchema.optional().default("pulse"),
  position: z.number().int().min(0).optional(),
});

export const updateStepSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  image_url: z.string().trim().min(1).optional(),
  hotspot_x: z.number().finite().transform(clampHotspotCoord).optional(),
  hotspot_y: z.number().finite().transform(clampHotspotCoord).optional(),
  zoom: z.number().finite().transform(clampZoom).optional(),
  tooltip_placement: tooltipPlacementSchema.optional(),
  highlight_shape: highlightShapeSchema.optional(),
});

export const reorderStepsSchema = z.object({
  stepIds: z
    .array(z.string().min(1))
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate stepIds are not allowed"),
});

export const analyticsEventSchema = z.object({
  demoId: z.string().min(1).max(80).optional(),
  slug: z.string().min(1).max(80).optional(),
  stepId: z.string().min(1).max(80).nullable().optional(),
  stepIndex: z.number().int().min(0).max(500).optional().default(0),
  sessionId: z.string().trim().min(4).max(128),
  eventType: z.enum(["view", "step_view", "complete", "cta_click"]),
  referrer: z.string().max(500).optional().default(""),
});

export const importCaptureSchema = z.object({
  title: z.string().trim().min(1).max(120).optional().default("Captured Walkthrough"),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(500).optional().default("Captured with the Guyde Chrome Extension"),
  accent_color: hexColor.optional().default("#38BDF8"),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120).optional(),
        description: z.string().trim().max(500).optional().default(""),
        screenshotDataUrl: z.string().min(30),
        hotspot_x: z.number().finite().transform(clampHotspotCoord),
        hotspot_y: z.number().finite().transform(clampHotspotCoord),
        zoom: z.number().finite().transform(clampZoom).optional().default(1.25),
        tooltip_placement: tooltipPlacementSchema.optional().default("auto"),
        elementLabel: z.string().trim().max(120).optional(),
        pageUrl: z.string().trim().max(500).optional(),
      })
    )
    .min(1, "At least one captured step is required")
    .max(50, "Maximum 50 steps per capture import"),
});
