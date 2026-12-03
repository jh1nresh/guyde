import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetDbForTesting } from "@/lib/db";
import { createStudioSessionToken, STUDIO_COOKIE_NAME } from "@/lib/auth";
import * as demosRoute from "@/app/api/demos/route";
import * as demoIdRoute from "@/app/api/demos/[id]/route";
import * as stepsRoute from "@/app/api/demos/[id]/steps/route";
import * as stepIdRoute from "@/app/api/demos/[id]/steps/[stepId]/route";
import * as analyticsEventRoute from "@/app/api/analytics/event/route";
import * as demoAnalyticsRoute from "@/app/api/demos/[id]/analytics/route";
import * as uploadsRoute from "@/app/api/uploads/route";
import * as uploadGetRoute from "@/app/api/uploads/[filename]/route";
import * as importCaptureRoute from "@/app/api/demos/import-capture/route";
import * as tokensRoute from "@/app/api/tokens/route";
import * as embedJsRoute from "@/app/embed.js/route";

const TEST_API_TOKEN = "guyde_test_secret_token_999";
const VALID_PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex"
);

let tmpDir: string;

function makeJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = {}
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Guyde API Routes & Auth Boundaries", () => {
  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "guyde-test-"));
    process.env.GUYDE_DB_PATH = path.join(tmpDir, "test.db");
    process.env.GUYDE_UPLOAD_DIR = path.join(tmpDir, "uploads");
    process.env.GUYDE_API_TOKEN = TEST_API_TOKEN;
    process.env.GUYDE_SESSION_SECRET = "test-session-secret-key";
    delete process.env.GUYDE_LICENSE_KEY;
    resetDbForTesting();
  });

  afterAll(() => {
    resetDbForTesting();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("seeds the flagship 5-step /d/demo walkthrough on first boot", async () => {
    const res = await demosRoute.GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    const flagship = data.demos.find((d: { slug: string }) => d.slug === "demo");
    expect(flagship).toBeDefined();
    expect(flagship.step_count).toBe(5);
    expect(flagship.view_count).toBeGreaterThan(0);
  });

  it("rejects unauthenticated mutations with 401", async () => {
    const createRes = await demosRoute.POST(
      makeJsonRequest("http://localhost:3103/api/demos", "POST", { title: "Unauthorized" })
    );
    expect(createRes.status).toBe(401);

    const patchRes = await demoIdRoute.PATCH(
      makeJsonRequest("http://localhost:3103/api/demos/demo_flagship_01", "PATCH", {
        title: "Hacked",
      }),
      { params: Promise.resolve({ id: "demo_flagship_01" }) }
    );
    expect(patchRes.status).toBe(401);

    const delRes = await demoIdRoute.DELETE(
      new NextRequest("http://localhost:3103/api/demos/demo_flagship_01", { method: "DELETE" }),
      { params: Promise.resolve({ id: "demo_flagship_01" }) }
    );
    expect(delRes.status).toBe(401);

    const uploadRes = await uploadsRoute.POST(
      new NextRequest("http://localhost:3103/api/uploads", { method: "POST" })
    );
    expect(uploadRes.status).toBe(401);
  });

  it("enforces strict API token auth on /api/demos/import-capture (rejects missing, invalid, or cookie-only)", async () => {
    const validDataUrl = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;
    const payload = {
      title: "Extension Capture",
      steps: [{ screenshotDataUrl: validDataUrl, hotspot_x: 50, hotspot_y: 50 }],
    };

    // Missing token -> 401
    const r1 = await importCaptureRoute.POST(
      makeJsonRequest("http://localhost:3103/api/demos/import-capture", "POST", payload)
    );
    expect(r1.status).toBe(401);

    // Wrong token -> 401
    const r2 = await importCaptureRoute.POST(
      makeJsonRequest("http://localhost:3103/api/demos/import-capture", "POST", payload, {
        authorization: "Bearer wrong_token",
      })
    );
    expect(r2.status).toBe(401);

    // Studio cookie without API token -> still 401 on import-capture!
    const cookieToken = createStudioSessionToken();
    const r3 = await importCaptureRoute.POST(
      makeJsonRequest("http://localhost:3103/api/demos/import-capture", "POST", payload, {
        cookie: `${STUDIO_COOKIE_NAME}=${cookieToken}`,
      })
    );
    expect(r3.status).toBe(401);
  });

  it("supports authenticated demo CRUD, rejects XSS CTA URLs, clamps hotspots/zoom, and enforces ee/ watermark gate", async () => {
    const authHeader = { authorization: `Bearer ${TEST_API_TOKEN}` };

    // Reject javascript: CTA URL
    const xssRes = await demosRoute.POST(
      makeJsonRequest(
        "http://localhost:3103/api/demos",
        "POST",
        { title: "Bad CTA", cta_url: "javascript:alert(1)" },
        authHeader
      )
    );
    expect(xssRes.status).toBe(400);

    // Reject reserved slug
    const reservedSlugRes = await demosRoute.POST(
      makeJsonRequest(
        "http://localhost:3103/api/demos",
        "POST",
        { title: "Reserved", slug: "studio" },
        authHeader
      )
    );
    expect(reservedSlugRes.status).toBe(400);

    // Create valid demo
    const createRes = await demosRoute.POST(
      makeJsonRequest(
        "http://localhost:3103/api/demos",
        "POST",
        {
          title: "Billing Walkthrough",
          slug: "billing-walkthrough",
          cta_url: "https://example.com/start",
          use_sample_slides: true,
        },
        authHeader
      )
    );
    expect(createRes.status).toBe(201);
    const { demo } = await createRes.json();
    expect(demo.slug).toBe("billing-walkthrough");
    expect(demo.steps.length).toBe(2);

    // Community edition blocks watermark removal (403)
    const wmRes = await demoIdRoute.PATCH(
      makeJsonRequest(
        `http://localhost:3103/api/demos/${demo.id}`,
        "PATCH",
        { show_watermark: false },
        authHeader
      ),
      { params: Promise.resolve({ id: demo.id }) }
    );
    expect(wmRes.status).toBe(403);

    // Add step with out-of-range hotspot & zoom -> clamped safely
    const addStepRes = await stepsRoute.POST(
      makeJsonRequest(
        `http://localhost:3103/api/demos/${demo.id}/steps`,
        "POST",
        {
          title: "Clamped Step",
          image_url: "/samples/slide-3.svg",
          hotspot_x: 180,
          hotspot_y: -40,
          zoom: 9.5,
        },
        authHeader
      ),
      { params: Promise.resolve({ id: demo.id }) }
    );
    expect(addStepRes.status).toBe(201);
    const { step } = await addStepRes.json();
    expect(step.hotspot_x).toBe(100);
    expect(step.hotspot_y).toBe(0);
    expect(step.zoom).toBe(3);

    // Reorder steps
    const reversedIds = [step.id, demo.steps[1].id, demo.steps[0].id];
    const reorderRes = await stepsRoute.PATCH(
      makeJsonRequest(
        `http://localhost:3103/api/demos/${demo.id}/steps`,
        "PATCH",
        { stepIds: reversedIds },
        authHeader
      ),
      { params: Promise.resolve({ id: demo.id }) }
    );
    expect(reorderRes.status).toBe(200);
    const reordered = await reorderRes.json();
    expect(reordered.steps[0].id).toBe(step.id);

    // Delete step
    const delStepRes = await stepIdRoute.DELETE(
      new NextRequest(`http://localhost:3103/api/demos/${demo.id}/steps/${step.id}`, {
        method: "DELETE",
        headers: authHeader,
      }),
      { params: Promise.resolve({ id: demo.id, stepId: step.id }) }
    );
    expect(delStepRes.status).toBe(200);
  });

  it("uploads valid PNG, serves it with nosniff, and blocks spoofed files & traversal", async () => {
    const authHeader = { authorization: `Bearer ${TEST_API_TOKEN}` };

    const validForm = new FormData();
    validForm.append("file", new File([VALID_PNG_BYTES], "screen.png", { type: "image/png" }));
    const upRes = await uploadsRoute.POST(
      new NextRequest("http://localhost:3103/api/uploads", {
        method: "POST",
        headers: authHeader,
        body: validForm,
      })
    );
    expect(upRes.status).toBe(201);
    const uploaded = await upRes.json();
    expect(uploaded.url).toMatch(/^\/api\/uploads\/[a-f0-9-]+\.png$/);

    // Serve uploaded PNG
    const getRes = await uploadGetRoute.GET(
      new NextRequest(`http://localhost:3103${uploaded.url}`),
      { params: Promise.resolve({ filename: uploaded.filename }) }
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(getRes.headers.get("content-type")).toBe("image/png");

    // Path traversal GET -> 400
    const travRes = await uploadGetRoute.GET(
      new NextRequest("http://localhost:3103/api/uploads/..%2F..%2Fetc%2Fpasswd"),
      { params: Promise.resolve({ filename: "../../etc/passwd" }) }
    );
    expect(travRes.status).toBe(400);

    // Spoofed PNG upload -> 415
    const spoofForm = new FormData();
    spoofForm.append("file", new File(["<script>alert(1)</script>"], "x.png", { type: "image/png" }));
    const spoofRes = await uploadsRoute.POST(
      new NextRequest("http://localhost:3103/api/uploads", {
        method: "POST",
        headers: authHeader,
        body: spoofForm,
      })
    );
    expect(spoofRes.status).toBe(415);
  });

  it("mints a DB API token and imports a Chrome Extension capture end-to-end", async () => {
    const authHeader = { authorization: `Bearer ${TEST_API_TOKEN}` };
    const tokRes = await tokensRoute.POST(
      makeJsonRequest("http://localhost:3103/api/tokens", "POST", { name: "CI Extension" }, authHeader)
    );
    expect(tokRes.status).toBe(201);
    const { rawToken } = await tokRes.json();
    expect(rawToken).toMatch(/^guyde_tok_/);

    const validDataUrl = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;
    const importRes = await importCaptureRoute.POST(
      makeJsonRequest(
        "http://localhost:3103/api/demos/import-capture",
        "POST",
        {
          title: "Chrome Recorded Checkout",
          steps: [
            {
              screenshotDataUrl: validDataUrl,
              hotspot_x: 72.4,
              hotspot_y: 28.9,
              elementLabel: "Upgrade to Pro",
              pageUrl: "https://app.example.com/billing",
            },
            {
              screenshotDataUrl: validDataUrl,
              hotspot_x: 140, // Should clamp to 100
              hotspot_y: -10, // Should clamp to 0
              zoom: 4.5, // Should clamp to 3.0
              elementLabel: "Confirm",
            },
          ],
        },
        { authorization: `Bearer ${rawToken}` }
      )
    );
    expect(importRes.status).toBe(201);
    const imported = await importRes.json();
    expect(imported.demo.steps).toHaveLength(2);
    expect(imported.demo.steps[0].title).toContain("Upgrade to Pro");
    expect(imported.demo.steps[1].hotspot_x).toBe(100);
    expect(imported.demo.steps[1].hotspot_y).toBe(0);
    expect(imported.demo.steps[1].zoom).toBe(3);

    // Record real viewer analytics events and verify funnel math
    const demoId = imported.demo.id;
    const step0 = imported.demo.steps[0].id;
    const step1 = imported.demo.steps[1].id;

    const events = [
      { demoId, stepId: step0, stepIndex: 0, sessionId: "viewer_a", eventType: "view" },
      { demoId, stepId: step0, stepIndex: 0, sessionId: "viewer_a", eventType: "step_view" },
      { demoId, stepId: step1, stepIndex: 1, sessionId: "viewer_a", eventType: "step_view" },
      { demoId, stepId: step1, stepIndex: 1, sessionId: "viewer_a", eventType: "complete" },
      { demoId, stepId: step1, stepIndex: 1, sessionId: "viewer_a", eventType: "cta_click" },
      { demoId, stepId: step0, stepIndex: 0, sessionId: "viewer_b", eventType: "view" },
      { demoId, stepId: step0, stepIndex: 0, sessionId: "viewer_b", eventType: "step_view" },
    ];

    for (const ev of events) {
      const r = await analyticsEventRoute.POST(
        makeJsonRequest("http://localhost:3103/api/analytics/event", "POST", ev)
      );
      expect(r.status).toBe(201);
    }

    const funnelRes = await demoAnalyticsRoute.GET(
      new NextRequest(`http://localhost:3103/api/demos/${demoId}/analytics`),
      { params: Promise.resolve({ id: demoId }) }
    );
    expect(funnelRes.status).toBe(200);
    const { analytics } = await funnelRes.json();
    expect(analytics.totalViews).toBe(2);
    expect(analytics.completions).toBe(1);
    expect(analytics.completionRate).toBe(50);
    expect(analytics.ctaClicks).toBe(1);
    expect(analytics.steps[0].reachedCount).toBe(2);
    expect(analytics.steps[1].reachedCount).toBe(1);
    expect(analytics.steps[0].dropOffCount).toBe(1);
    expect(analytics.steps[0].dropOffRate).toBe(50);
  });

  it("serves /embed.js with application/javascript content-type", async () => {
    const res = await embedJsRoute.GET(new NextRequest("http://localhost:3103/embed.js"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/javascript");
    const body = await res.text();
    expect(body).toContain("window.Guyde");
    expect(body).toContain("data-guyde-demo");
  });
});
