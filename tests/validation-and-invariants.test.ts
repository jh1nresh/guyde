import crypto from "crypto";
import { describe, expect, it } from "vitest";
import {
  clampHotspotCoord,
  clampZoom,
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
import { canRemoveWatermark, evaluateLeadCaptureGate, resolveEnterpriseEntitlements } from "@ee/index";

// Minimal valid 1x1 PNG header + body bytes for upload tests
const VALID_PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

describe("Hotspot & Zoom Bounds Invariants", () => {
  it("always clamps hotspot coordinates into [0, 100]", () => {
    const samples = [
      -1000, -0.01, 0, 0.123, 50, 99.999, 100, 100.01, 999999,
      Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY,
    ];
    for (const val of samples) {
      const clamped = clampHotspotCoord(val);
      expect(Number.isFinite(clamped)).toBe(true);
      expect(clamped).toBeGreaterThanOrEqual(0);
      expect(clamped).toBeLessThanOrEqual(100);
    }
    expect(clampHotspotCoord(-5)).toBe(0);
    expect(clampHotspotCoord(142.8)).toBe(100);
    expect(clampHotspotCoord(33.336)).toBe(33.34);
  });

  it("always clamps zoom factor into [1.0, 3.0]", () => {
    const samples = [
      -10, 0, 0.5, 0.99, 1, 1.45, 2.2, 3, 3.01, 100,
      Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY,
    ];
    for (const val of samples) {
      const clamped = clampZoom(val);
      expect(Number.isFinite(clamped)).toBe(true);
      expect(clamped).toBeGreaterThanOrEqual(1);
      expect(clamped).toBeLessThanOrEqual(3);
    }
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(8.5)).toBe(3);
    expect(clampZoom(1.55)).toBe(1.55);
  });
});

describe("Slug Validation", () => {
  it("accepts clean lowercase slugs", () => {
    expect(validateSlug("demo")).toEqual({ ok: true, slug: "demo" });
    expect(validateSlug("product-tour-2026")).toEqual({ ok: true, slug: "product-tour-2026" });
    expect(validateSlug("  My-Demo  ")).toEqual({ ok: true, slug: "my-demo" });
  });

  it("rejects reserved, malformed, and path-like slugs", () => {
    const badSlugs = [
      "a",
      "-leading",
      "trailing-",
      "double--hyphen",
      "../etc",
      "has space",
      "has/slash",
      "api",
      "studio",
      "embed",
      "d",
      "uploads",
      "a".repeat(65),
    ];
    for (const bad of badSlugs) {
      const res = validateSlug(bad);
      expect(res.ok).toBe(false);
    }
  });
});

describe("XSS & CTA URL Safety", () => {
  it("allows empty string and valid http/https URLs", () => {
    expect(validateSafeHttpUrl("")).toEqual({ ok: true, url: "" });
    expect(validateSafeHttpUrl("https://guyde.dev/signup?ref=demo").ok).toBe(true);
    expect(validateSafeHttpUrl("http://localhost:3103/studio").ok).toBe(true);
  });

  it("rejects javascript:, data:, vbscript:, file:, protocol-relative, and control-char URLs", () => {
    const xssPayloads = [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(document.cookie)",
      "  javascript:void(0)",
      "java\nscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "//evil.example/phish",
      "ftp://example.com/file",
      "not-a-url",
    ];
    for (const payload of xssPayloads) {
      const res = validateSafeHttpUrl(payload);
      expect(res.ok, `Expected payload to be rejected: ${payload}`).toBe(false);
    }
  });

  it("validates step image URLs strictly", () => {
    expect(validateSafeImageUrl("/samples/slide-1.svg").ok).toBe(true);
    expect(validateSafeImageUrl("/api/uploads/abc-123.png").ok).toBe(true);
    expect(validateSafeImageUrl("https://cdn.example.com/shot.webp").ok).toBe(true);
    expect(validateSafeImageUrl("/api/uploads/../../etc/passwd.png").ok).toBe(false);
    expect(validateSafeImageUrl("javascript:alert(1)").ok).toBe(false);
    expect(validateSafeImageUrl("data:image/svg+xml,<svg onload=alert(1)>").ok).toBe(false);
  });
});

describe("Upload Security Validation", () => {
  it("accepts valid PNG bytes and detects magic signature", () => {
    expect(detectImageMimeFromMagicBytes(VALID_PNG_BYTES)).toBe("image/png");
    const res = validateImageUpload({
      buffer: VALID_PNG_BYTES,
      declaredMime: "image/png",
      originalFilename: "capture-01.png",
    });
    expect(res.ok).toBe(true);
  });

  it("rejects SVG, HTML, spoofed MIME, oversized files, and traversal filenames", () => {
    // Disallowed MIME
    const svgBuf = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>");
    expect(
      validateImageUpload({ buffer: svgBuf, declaredMime: "image/svg+xml", originalFilename: "x.svg" }).ok
    ).toBe(false);

    // Spoofed MIME (HTML claiming to be image/png)
    const fakePng = validateImageUpload({
      buffer: Buffer.from("<html><body>not a png</body></html>"),
      declaredMime: "image/png",
      originalFilename: "fake.png",
    });
    expect(fakePng.ok).toBe(false);
    if (!fakePng.ok) expect(fakePng.status).toBe(415);

    // Oversized file
    const big = validateImageUpload({
      buffer: VALID_PNG_BYTES,
      declaredMime: "image/png",
      originalFilename: "ok.png",
      maxBytes: 16,
    });
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.status).toBe(413);

    // Path traversal filename
    const trav = validateImageUpload({
      buffer: VALID_PNG_BYTES,
      declaredMime: "image/png",
      originalFilename: "../../etc/passwd.png",
    });
    expect(trav.ok).toBe(false);
    if (!trav.ok) expect(trav.status).toBe(400);

    // resolveSafeUploadPath rejects traversal
    expect(resolveSafeUploadPath("../secret.png")).toBeNull();
    expect(resolveSafeUploadPath("sub/file.png")).toBeNull();
    expect(resolveSafeUploadPath("file.svg")).toBeNull();
    expect(resolveSafeUploadPath("valid-uuid-123.png")).not.toBeNull();
  });

  it("validates base64 data URLs for Chrome Extension capture", () => {
    const validDataUrl = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;
    expect(parseAndValidateDataUrl(validDataUrl).ok).toBe(true);

    const badDataUrl = `data:image/png;base64,${Buffer.from("not-an-image-at-all").toString("base64")}`;
    expect(parseAndValidateDataUrl(badDataUrl).ok).toBe(false);

    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`;
    expect(parseAndValidateDataUrl(svgDataUrl).ok).toBe(false);
  });
});

describe("Funnel Analytics Math Invariants", () => {
  const steps = [
    { id: "s0", position: 0, title: "Step 1" },
    { id: "s1", position: 1, title: "Step 2" },
    { id: "s2", position: 2, title: "Step 3" },
    { id: "s3", position: 3, title: "Step 4" },
  ];

  it("handles empty events cleanly without NaN or Infinity", () => {
    const funnel = computeFunnelMetrics("d1", steps, []);
    expect(funnel.totalViews).toBe(0);
    expect(funnel.completions).toBe(0);
    expect(funnel.completionRate).toBe(0);
    expect(funnel.ctaClickRate).toBe(0);
    for (const s of funnel.steps) {
      expect(s.reachedCount).toBe(0);
      expect(s.retentionRate).toBe(0);
      expect(s.dropOffRate).toBe(0);
    }
  });

  it("enforces bounded rates and monotonic funnel counts across randomized event streams", () => {
    // Deterministic PRNG for property testing
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let trial = 0; trial < 25; trial++) {
      const events: Array<{
        session_id: string;
        event_type: "view" | "step_view" | "complete" | "cta_click";
        step_id: string | null;
        step_index: number;
      }> = [];

      const sessionCount = 1 + Math.floor(rand() * 40);
      for (let s = 0; s < sessionCount; s++) {
        const sid = `sess_${trial}_${s}`;
        events.push({ session_id: sid, event_type: "view", step_id: "s0", step_index: 0 });
        const maxStep = Math.floor(rand() * steps.length);
        for (let idx = 0; idx <= maxStep; idx++) {
          // Intentionally add occasional duplicate step_views
          events.push({
            session_id: sid,
            event_type: "step_view",
            step_id: steps[idx].id,
            step_index: idx,
          });
          if (rand() < 0.3) {
            events.push({
              session_id: sid,
              event_type: "step_view",
              step_id: steps[idx].id,
              step_index: idx,
            });
          }
        }
        if (maxStep === steps.length - 1 && rand() < 0.7) {
          events.push({
            session_id: sid,
            event_type: "complete",
            step_id: steps[steps.length - 1].id,
            step_index: steps.length - 1,
          });
          if (rand() < 0.5) {
            events.push({
              session_id: sid,
              event_type: "cta_click",
              step_id: null,
              step_index: steps.length - 1,
            });
          }
        }
      }

      const funnel = computeFunnelMetrics("d1", steps, events);

      // Core invariants
      expect(funnel.totalViews).toBe(sessionCount);
      expect(funnel.completions).toBeGreaterThanOrEqual(0);
      expect(funnel.completions).toBeLessThanOrEqual(funnel.totalViews);
      expect(funnel.completionRate).toBeGreaterThanOrEqual(0);
      expect(funnel.completionRate).toBeLessThanOrEqual(100);
      expect(funnel.ctaClickRate).toBeGreaterThanOrEqual(0);
      expect(funnel.ctaClickRate).toBeLessThanOrEqual(100);

      for (let i = 0; i < funnel.steps.length; i++) {
        const cur = funnel.steps[i];
        expect(cur.reachedCount).toBeGreaterThanOrEqual(0);
        expect(cur.reachedCount).toBeLessThanOrEqual(funnel.totalViews);
        expect(cur.retentionRate).toBeGreaterThanOrEqual(0);
        expect(cur.retentionRate).toBeLessThanOrEqual(100);
        expect(cur.dropOffRate).toBeGreaterThanOrEqual(0);
        expect(cur.dropOffRate).toBeLessThanOrEqual(100);
        if (i > 0) {
          expect(cur.reachedCount).toBeLessThanOrEqual(funnel.steps[i - 1].reachedCount);
        }
        const nextCount = i < funnel.steps.length - 1 ? funnel.steps[i + 1].reachedCount : funnel.completions;
        expect(cur.dropOffCount).toBe(Math.max(0, cur.reachedCount - nextCount));
      }
    }
  });
});

describe("Open-Core ee/ Entitlements Boundary", () => {
  it("defaults to community edition without a valid signed license key", () => {
    const ent = resolveEnterpriseEntitlements(undefined);
    expect(ent.tier).toBe("community");
    expect(ent.features.removeWatermark).toBe(false);
    expect(canRemoveWatermark("guyde_pro_forgedkey.deadbeefdeadbeef")).toBe(false);
    expect(
      evaluateLeadCaptureGate(
        { enabled: true, triggerBeforeStep: 2, headline: "Unlock", requireWorkEmail: true },
        3,
        false
      ).shouldBlock
    ).toBe(false);
  });

  it("unlocks pro entitlements for a validly signed license key", () => {
    const payload = "acme_workspace_01";
    const sig = crypto
      .createHmac("sha256", "guyde-ee-v1-boundary")
      .update(`pro:${payload}`)
      .digest("hex")
      .slice(0, 32);
    const key = `guyde_pro_${payload}.${sig}`;
    const ent = resolveEnterpriseEntitlements(key);
    expect(ent.tier).toBe("pro");
    expect(ent.valid).toBe(true);
    expect(ent.features.removeWatermark).toBe(true);
    expect(ent.features.aiVoiceover).toBe(true);
    expect(ent.features.teamWorkspaces).toBe(false);
  });
});
