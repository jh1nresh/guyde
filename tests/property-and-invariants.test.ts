import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  clampHotspotCoord,
  clampZoom,
  computeCameraTransform,
  computeSafeTooltipBox,
  reorderStepsSchema,
  slugifyTitle,
  validateSafeHttpUrl,
  validateSafeImageUrl,
  validateSlug,
} from "@/lib/validation";
import {
  detectImageMimeFromMagicBytes,
  parseAndValidateDataUrl,
  resolveSafeUploadPath,
  validateImageUpload,
} from "@/lib/uploads";
import { computeFunnelMetrics } from "@/lib/analytics";
import {
  computeDemoFunnelUncached,
  createDemo,
  createStep,
  deleteStep,
  getDemoById,
  getDemoFunnelAnalytics,
  ingestAnalyticsEventByTarget,
  listDemos,
  recordAnalyticsEvent,
  reorderSteps,
  resetDbForTesting,
} from "@/lib/db";
import { createStudioSessionToken, verifyStudioSessionToken } from "@/lib/auth";
import { canRemoveWatermark, resolveEnterpriseEntitlements } from "@ee/index";
import type { TooltipPlacement } from "@/lib/types";

function makeRng(seedStart: number) {
  let seed = seedStart >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const VALID_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);
const VALID_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16, 0x11)]);
const VALID_WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4, 0x20), Buffer.from("WEBP"), Buffer.alloc(8, 0x00)]);

describe("Property 1: Coordinate, Zoom & Tooltip Viewport Bounds (1,000 trials)", () => {
  const placements: TooltipPlacement[] = ["auto", "top", "bottom", "left", "right"];

  it("counterexample regression: extreme corners (0,0) & (100,100) with hostile explicit placements never clip off-screen", () => {
    const corners: Array<[number, number]> = [[0, 0], [100, 0], [0, 100], [100, 100], [50, 50]];
    const w = 34, h = 34;
    for (const [hx, hy] of corners) {
      for (const zoom of [1, 1.5, 3]) {
        const cam = computeCameraTransform(hx, hy, zoom);
        expect(cam.viewX).toBeGreaterThanOrEqual(0);
        expect(cam.viewX).toBeLessThanOrEqual(100);
        expect(cam.viewY).toBeGreaterThanOrEqual(0);
        expect(cam.viewY).toBeLessThanOrEqual(100);

        for (const p of placements) {
          const box = computeSafeTooltipBox(cam.viewX, cam.viewY, p, w, h);
          expect(box.leftPct).toBeGreaterThanOrEqual(0);
          expect(box.leftPct + w).toBeLessThanOrEqual(100);
          expect(box.topPct).toBeGreaterThanOrEqual(0);
          expect(box.topPct + h).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it("holds across 1,000 randomized coordinates, zooms, NaN/Infinity, and placements", () => {
    const rand = makeRng(1001);
    const w = 34, h = 34;
    for (let i = 0; i < 1000; i++) {
      const rx = i % 50 === 0 ? Number.NaN : i % 37 === 0 ? Number.POSITIVE_INFINITY : (rand() - 0.5) * 400;
      const ry = i % 43 === 0 ? Number.NEGATIVE_INFINITY : (rand() - 0.5) * 400;
      const rz = i % 31 === 0 ? Number.NaN : (rand() - 0.2) * 10;

      const x = clampHotspotCoord(rx);
      const y = clampHotspotCoord(ry);
      const z = clampZoom(rz);
      expect(Number.isFinite(x) && x >= 0 && x <= 100).toBe(true);
      expect(Number.isFinite(y) && y >= 0 && y <= 100).toBe(true);
      expect(Number.isFinite(z) && z >= 1 && z <= 3).toBe(true);

      const cam = computeCameraTransform(rx, ry, rz);
      expect(cam.viewX).toBeGreaterThanOrEqual(-1e-9);
      expect(cam.viewX).toBeLessThanOrEqual(100 + 1e-9);
      expect(cam.viewY).toBeGreaterThanOrEqual(-1e-9);
      expect(cam.viewY).toBeLessThanOrEqual(100 + 1e-9);

      const placement = placements[i % placements.length];
      const box = computeSafeTooltipBox(cam.viewX, cam.viewY, placement, w, h);
      expect(box.leftPct).toBeGreaterThanOrEqual(0);
      expect(box.leftPct + w).toBeLessThanOrEqual(100);
      expect(box.topPct).toBeGreaterThanOrEqual(0);
      expect(box.topPct + h).toBeLessThanOrEqual(100);
    }
  });
});

describe("Property 2: Step Contiguity (0..n-1) & Reorder Uniqueness (200 trials)", () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "guyde-prop-steps-"));
    process.env.GUYDE_DB_PATH = path.join(tmpDir, "steps.db");
    resetDbForTesting();
  });

  afterAll(() => {
    resetDbForTesting();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("counterexample regression: rejects duplicate stepIds [A, A] in both Zod and DB reorderSteps", () => {
    const demo = createDemo({
      slug: "dup-reorder-test", title: "Dup Reorder", description: "", accent_color: "#38BDF8",
      cta_title: "", cta_description: "", cta_button_label: "", cta_url: "",
      initialSteps: [
        { title: "A", description: "", image_url: "/samples/slide-1.svg", hotspot_x: 20, hotspot_y: 20, zoom: 1, tooltip_placement: "auto", highlight_shape: "pulse" },
        { title: "B", description: "", image_url: "/samples/slide-2.svg", hotspot_x: 80, hotspot_y: 80, zoom: 1.5, tooltip_placement: "auto", highlight_shape: "ring" },
      ],
    });
    const [a] = demo.steps;
    expect(reorderStepsSchema.safeParse({ stepIds: [a.id, a.id] }).success).toBe(false);
    expect(reorderSteps(demo.id, [a.id, a.id])).toBeNull();

    // Negative / NaN / float positions in createStep still yield contiguous 0..n-1
    createStep(demo.id, { title: "Neg", description: "", image_url: "/samples/slide-1.svg", hotspot_x: -50, hotspot_y: 200, zoom: 9, tooltip_placement: "auto", highlight_shape: "pulse", position: -5 });
    createStep(demo.id, { title: "Float", description: "", image_url: "/samples/slide-1.svg", hotspot_x: 50, hotspot_y: 50, zoom: 1.2, tooltip_placement: "auto", highlight_shape: "pulse", position: 1.7 });
    createStep(demo.id, { title: "NaN", description: "", image_url: "/samples/slide-1.svg", hotspot_x: Number.NaN, hotspot_y: Number.NaN, zoom: Number.NaN, tooltip_placement: "auto", highlight_shape: "pulse", position: Number.NaN });

    const fresh = getDemoById(demo.id)!;
    expect(fresh.steps.map((s) => s.position)).toEqual([0, 1, 2, 3, 4]);
    for (const st of fresh.steps) {
      expect(st.hotspot_x).toBeGreaterThanOrEqual(0);
      expect(st.hotspot_x).toBeLessThanOrEqual(100);
      expect(st.hotspot_y).toBeGreaterThanOrEqual(0);
      expect(st.hotspot_y).toBeLessThanOrEqual(100);
      expect(st.zoom).toBeGreaterThanOrEqual(1);
      expect(st.zoom).toBeLessThanOrEqual(3);
    }
  });

  it("maintains strict 0..n-1 contiguity across 200 random add/delete/reorder operations", () => {
    const rand = makeRng(2026);
    const demo = createDemo({
      slug: "fuzz-steps", title: "Fuzz Steps", description: "", accent_color: "#38BDF8",
      cta_title: "", cta_description: "", cta_button_label: "", cta_url: "", initialSteps: [],
    });

    for (let op = 0; op < 200; op++) {
      const current = getDemoById(demo.id)!;
      const n = current.steps.length;
      const roll = rand();

      if (n === 0 || (n < 12 && roll < 0.45)) {
        const pos = Math.floor((rand() - 0.2) * (n + 4));
        createStep(demo.id, {
          title: `Step ${op}`, description: "", image_url: "/samples/slide-1.svg",
          hotspot_x: rand() * 140 - 20, hotspot_y: rand() * 140 - 20, zoom: rand() * 5,
          tooltip_placement: "auto", highlight_shape: "pulse", position: pos,
        });
      } else if (roll < 0.75 && n > 1) {
        const ids = current.steps.map((s) => s.id);
        if (op % 7 === 0) {
          // Hostile duplicate attempt must be rejected
          const dup = [...ids];
          dup[dup.length - 1] = dup[0];
          expect(reorderSteps(demo.id, dup)).toBeNull();
        } else {
          for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
          }
          expect(reorderSteps(demo.id, ids)).not.toBeNull();
        }
      } else if (n > 0) {
        const victim = current.steps[Math.floor(rand() * n)];
        expect(deleteStep(demo.id, victim.id)).toBe(true);
      }

      const after = getDemoById(demo.id)!;
      expect(after.steps.map((s) => s.position)).toEqual(after.steps.map((_, i) => i));
      expect(new Set(after.steps.map((s) => s.id)).size).toBe(after.steps.length);
    }
  });
});

describe("Property 3: Funnel Analytics Soundness & SQL/JS Equivalence (200 trials)", () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "guyde-prop-funnel-"));
    process.env.GUYDE_DB_PATH = path.join(tmpDir, "funnel.db");
    resetDbForTesting();
  });

  afterAll(() => {
    resetDbForTesting();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("counterexample regression: duplicate clicks/completes & whitespace sessions never inflate rates > 100%", () => {
    const steps = [
      { id: "s0", position: 0, title: "One" },
      { id: "s1", position: 1, title: "Two" },
      { id: "s2", position: 2, title: "Three" },
    ];
    const hostileEvents = [
      { session_id: "   ", event_type: "view" as const, step_id: "s0", step_index: 0 },
      { session_id: "\t\n", event_type: "complete" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "step_view" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "step_view" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "complete" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "complete" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "complete" as const, step_id: "s2", step_index: 2 },
      { session_id: "viewer_1", event_type: "cta_click" as const, step_id: null, step_index: 2 },
      { session_id: "viewer_1", event_type: "cta_click" as const, step_id: null, step_index: 2 },
      // Non-integer / out-of-range step_index fallback
      { session_id: "viewer_2", event_type: "step_view" as const, step_id: "deleted_step", step_index: 1.5 },
      { session_id: "viewer_2", event_type: "step_view" as const, step_id: null, step_index: -3 },
    ];

    const f = computeFunnelMetrics("d", steps, hostileEvents);
    expect(f.totalViews).toBe(2);
    expect(f.completions).toBe(1);
    expect(f.completionRate).toBe(50);
    expect(f.ctaClicks).toBe(1);
    expect(f.ctaClickRate).toBe(50);
    expect(f.steps[0].reachedCount).toBe(1);
    expect(f.steps[1].reachedCount).toBe(1);
    expect(f.steps[2].reachedCount).toBe(1);

    // 0-step demo with events never divides by zero or exceeds 100%
    const emptyStepFunnel = computeFunnelMetrics("d0", [], [
      { session_id: "v1", event_type: "view", step_id: null, step_index: 0 },
      { session_id: "v1", event_type: "complete", step_id: null, step_index: 0 },
    ]);
    expect(emptyStepFunnel.totalViews).toBe(1);
    expect(emptyStepFunnel.completionRate).toBe(100);
    expect(emptyStepFunnel.steps).toEqual([]);
  });

  it("matches SQLite getDemoFunnelAnalytics, computeDemoFunnelUncached, listDemos, and pure JS across 200 trials", () => {
    const rand = makeRng(3030);
    const eventTypes = ["view", "step_view", "complete", "cta_click"] as const;

    for (let trial = 0; trial < 200; trial++) {
      const stepCount = trial % 25 === 0 ? 0 : 1 + (trial % 5);
      const steps = Array.from({ length: stepCount }, (_, i) => ({ id: `st_${i}`, position: i, title: `Step ${i + 1}` }));
      const sessionCount = Math.floor(rand() * 15);
      const events: Array<{ session_id: string; event_type: (typeof eventTypes)[number]; step_id: string | null; step_index: number }> = [];

      for (let e = 0; e < sessionCount * 4; e++) {
        const sid = e % 19 === 0 ? "   " : `s_${Math.floor(rand() * Math.max(1, sessionCount))}`;
        const event_type = eventTypes[Math.floor(rand() * eventTypes.length)];
        const stepIdx = stepCount > 0 ? Math.floor(rand() * (stepCount + 1)) - 1 : 0;
        const step_id = stepIdx >= 0 && stepIdx < stepCount && rand() < 0.7 ? steps[stepIdx].id : null;
        events.push({ session_id: sid, event_type, step_id, step_index: stepIdx });
      }

      const f = computeFunnelMetrics(`d_${trial}`, steps, events);
      expect(f.completions).toBeLessThanOrEqual(f.totalViews);
      expect(f.completionRate).toBeGreaterThanOrEqual(0);
      expect(f.completionRate).toBeLessThanOrEqual(100);
      expect(f.ctaClicks).toBeLessThanOrEqual(f.totalViews);
      expect(f.ctaClickRate).toBeGreaterThanOrEqual(0);
      expect(f.ctaClickRate).toBeLessThanOrEqual(100);
      for (let i = 0; i < f.steps.length; i++) {
        const cur = f.steps[i];
        expect(cur.reachedCount).toBeGreaterThanOrEqual(0);
        expect(cur.reachedCount).toBeLessThanOrEqual(f.totalViews);
        expect(cur.retentionRate).toBeGreaterThanOrEqual(0);
        expect(cur.retentionRate).toBeLessThanOrEqual(100);
        expect(cur.dropOffRate).toBeGreaterThanOrEqual(0);
        expect(cur.dropOffRate).toBeLessThanOrEqual(100);
        if (i > 0) expect(cur.reachedCount).toBeLessThanOrEqual(f.steps[i - 1].reachedCount);
      }

      // Cross-check SQLite engine vs pure JS on every 10th trial
      if (trial % 10 === 0) {
        const created = createDemo({
          slug: `sql-equiv-${trial}`, title: `SQL Equiv ${trial}`, description: "", accent_color: "#38BDF8",
          cta_title: "", cta_description: "", cta_button_label: "", cta_url: "",
          initialSteps: steps.map((st) => ({
            title: st.title, description: "", image_url: "/samples/slide-1.svg",
            hotspot_x: 50, hotspot_y: 50, zoom: 1.2, tooltip_placement: "auto", highlight_shape: "pulse",
          })),
        });
        const mappedEvents = events.map((ev) => {
          const realStep = ev.step_id ? created.steps[Number(ev.step_id.slice(3))]?.id ?? null : null;
          recordAnalyticsEvent({
            demoId: created.id, stepId: realStep, stepIndex: ev.step_index,
            sessionId: ev.session_id, eventType: ev.event_type, referrer: "", userAgent: "test",
          });
          return { ...ev, step_id: realStep };
        });

        const expected = computeFunnelMetrics(created.id, created.steps, mappedEvents);
        const fromSqlUncached = computeDemoFunnelUncached(created.id)!;
        const fromSqlCached1 = getDemoFunnelAnalytics(created.id)!;
        const fromSqlCached2 = getDemoFunnelAnalytics(created.id)!;
        expect(fromSqlUncached).toEqual(expected);
        expect(fromSqlCached1).toEqual(expected);
        expect(fromSqlCached2).toEqual(expected);

        const summary = listDemos().find((d) => d.id === created.id)!;
        expect(summary.view_count).toBe(expected.totalViews);
        expect(summary.completion_rate).toBe(expected.completionRate);

        // New ingested event immediately invalidates SQLite cache
        ingestAnalyticsEventByTarget({
          demoId: created.id, stepId: created.steps[0]?.id ?? null, stepIndex: 0,
          sessionId: `brand_new_${trial}`, eventType: "view", referrer: "", userAgent: "test",
        });
        expect(getDemoFunnelAnalytics(created.id)!.totalViews).toBe(expected.totalViews + 1);
      }
    }
  });
});

describe("Property 4 & 5: Upload Magic-Byte, Path Traversal, XSS URL & Slug Safety (500 trials)", () => {
  it("validates PNG/JPEG/WebP magic bytes and rejects 500 spoofed/oversized/traversal payloads", () => {
    const rand = makeRng(4040);
    expect(detectImageMimeFromMagicBytes(VALID_PNG)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(VALID_JPEG)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(VALID_WEBP)).toBe("image/webp");

    // Cross-MIME mismatch always rejected
    expect(validateImageUpload({ buffer: VALID_PNG, declaredMime: "image/jpeg" }).ok).toBe(false);
    expect(validateImageUpload({ buffer: VALID_JPEG, declaredMime: "image/png" }).ok).toBe(false);
    expect(validateImageUpload({ buffer: VALID_WEBP, declaredMime: "image/png" }).ok).toBe(false);

    // Oversized base64 data URL rejected pre-decode with 413
    const hugeDataUrl = `data:image/png;base64,${"A".repeat(400)}`;
    const hugeCheck = parseAndValidateDataUrl(hugeDataUrl, 64);
    expect(hugeCheck.ok).toBe(false);
    if (!hugeCheck.ok) expect(hugeCheck.status).toBe(413);

    const badNames = ["../a.png", "..\\a.png", "a/b.png", "a\\b.png", "a\0.png", "x.svg", "x.html", ".env", ""];
    for (let i = 0; i < 500; i++) {
      // Random non-image bytes must never pass magic-byte validation
      const len = 1 + Math.floor(rand() * 32);
      const buf = Buffer.alloc(len);
      for (let b = 0; b < len; b++) buf[b] = Math.floor(rand() * 256);
      if (buf[0] === 0x89 || buf[0] === 0xff || buf[0] === 0x52) buf[0] = 0x41; // avoid accidental valid header
      expect(validateImageUpload({ buffer: buf, declaredMime: "image/png" }).ok).toBe(false);

      const fname = i < badNames.length ? badNames[i] : `../dir_${i}/file.png`;
      expect(resolveSafeUploadPath(fname)).toBeNull();
    }
  });

  it("rejects 500 XSS/protocol-injection URLs and always produces valid slugs from slugifyTitle", () => {
    const rand = makeRng(5050);
    const schemes = ["javascript:", "JaVaScRiPt:", "data:text/html,", "vbscript:", "file:///", "ftp://", "//evil.com/", "java\tscript:", "https://ok.com/\n"];
    for (let i = 0; i < 500; i++) {
      const badUrl = `${schemes[i % schemes.length]}payload_${i}`;
      expect(validateSafeHttpUrl(badUrl).ok).toBe(false);
      expect(validateSafeImageUrl(badUrl).ok).toBe(false);

      const randomTitle = Array.from({ length: 1 + Math.floor(rand() * 80) }, () =>
        String.fromCharCode(32 + Math.floor(rand() * 94))
      ).join("");
      const slug = slugifyTitle(randomTitle);
      expect(validateSlug(slug).ok, `slugifyTitle produced invalid slug "${slug}" from "${randomTitle}"`).toBe(true);
    }
  });
});

describe("Property 6: Auth Session Tokens & EE Watermark Boundary (200 trials)", () => {
  it("rejects 200 forged/tampered EE license keys and invalid session tokens", () => {
    const rand = makeRng(6060);
    const validTok = createStudioSessionToken(3600);
    expect(verifyStudioSessionToken(validTok)).toBe(true);

    // Non-digit exp counterexamples
    expect(verifyStudioSessionToken("studio.1e20.abcd.deadbeef")).toBe(false);
    expect(verifyStudioSessionToken("studio.Infinity.abcd.deadbeef")).toBe(false);
    expect(verifyStudioSessionToken("studio.-100.abcd.deadbeef")).toBe(false);
    expect(verifyStudioSessionToken(createStudioSessionToken(-10))).toBe(false);

    for (let i = 0; i < 200; i++) {
      const tier = i % 2 === 0 ? "pro" : "ent";
      const payload = `org_${i}_${Math.floor(rand() * 1e9)}`;
      const fakeSig = crypto.randomBytes(16).toString("hex");
      const forgedKey = `guyde_${tier}_${payload}.${fakeSig}`;
      expect(canRemoveWatermark(forgedKey)).toBe(false);
      expect(resolveEnterpriseEntitlements(forgedKey).tier).toBe("community");

      // Validly signed key succeeds
      if (i < 10) {
        const realSig = crypto
          .createHmac("sha256", "guyde-ee-v1-boundary")
          .update(`${tier}:${payload}`)
          .digest("hex")
          .slice(0, 32);
        const realKey = `guyde_${tier}_${payload}.${realSig}`;
        expect(canRemoveWatermark(realKey)).toBe(true);
        expect(resolveEnterpriseEntitlements(realKey).tier).toBe(tier === "ent" ? "enterprise" : "pro");
      }
    }
  });
});
