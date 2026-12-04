import Database from "better-sqlite3";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import type {
  AnalyticsEventRecord,
  AnalyticsEventType,
  ApiTokenSummary,
  Demo,
  DemoStep,
  DemoSummary,
  DemoWithSteps,
  HighlightShape,
  TooltipPlacement,
} from "./types";
import { computeFunnelMetrics } from "./analytics";

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

export function getDbPath(): string {
  const defaultPath = process.env.VERCEL
    ? path.join("/tmp", "guyde", "guyde.db")
    : path.join(process.cwd(), "data", "guyde.db");
  const configured = process.env.GUYDE_DB_PATH || defaultPath;
  return configured === ":memory:" ? ":memory:" : path.resolve(configured);
}

export function resetDbForTesting(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors in tests
    }
    dbInstance = null;
    currentDbPath = null;
  }
}

export function getDb(): Database.Database {
  const targetPath = getDbPath();
  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new Database(targetPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  initSchema(db);
  seedIfEmpty(db);

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS demos (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      accent_color TEXT NOT NULL DEFAULT '#38BDF8',
      show_watermark INTEGER NOT NULL DEFAULT 1,
      cta_title TEXT NOT NULL DEFAULT '',
      cta_description TEXT NOT NULL DEFAULT '',
      cta_button_label TEXT NOT NULL DEFAULT '',
      cta_url TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS steps (
      id TEXT PRIMARY KEY,
      demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      hotspot_x REAL NOT NULL CHECK (hotspot_x >= 0 AND hotspot_x <= 100),
      hotspot_y REAL NOT NULL CHECK (hotspot_y >= 0 AND hotspot_y <= 100),
      zoom REAL NOT NULL DEFAULT 1.0 CHECK (zoom >= 1.0 AND zoom <= 3.0),
      tooltip_placement TEXT NOT NULL DEFAULT 'auto',
      highlight_shape TEXT NOT NULL DEFAULT 'pulse',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_steps_demo_position ON steps(demo_id, position);

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      step_id TEXT REFERENCES steps(id) ON DELETE SET NULL,
      step_index INTEGER NOT NULL DEFAULT 0,
      session_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      referrer TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_analytics_demo_created ON analytics_events(demo_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_demo_session ON analytics_events(demo_id, session_id, event_type);

    CREATE TABLE IF NOT EXISTS api_tokens (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_used_at TEXT
    );
  `);
}

function seedIfEmpty(db: Database.Database): void {
  const row = db.prepare("SELECT COUNT(*) as count FROM demos").get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();

  // Seed Flagship 5-step interactive SaaS demo at /d/demo
  const flagshipId = "demo_flagship_01";
  const defaultOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    (process.env.VERCEL ? "https://guyde.jeezlabs.io" : "http://localhost:3103");
  db.prepare(
    `INSERT INTO demos (
      id, slug, title, description, accent_color, show_watermark,
      cta_title, cta_description, cta_button_label, cta_url, is_published, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    flagshipId,
    "demo",
    "Deploy Edge Pipelines in 60 Seconds",
    "See how teams capture, annotate, and embed interactive product walkthroughs with Guyde — zero seat tax",
    "#38BDF8",
    1,
    "Build your first interactive demo in 2 minutes",
    "Self-host free under AGPL-3.0 or launch on Guyde Cloud Pro for $25/mo flat.",
    "Open Guyde Studio",
    `${defaultOrigin}/studio`,
    1,
    now,
    now
  );

  const flagshipSteps: Array<{
    id: string;
    position: number;
    title: string;
    description: string;
    image_url: string;
    hotspot_x: number;
    hotspot_y: number;
    zoom: number;
    tooltip_placement: TooltipPlacement;
    highlight_shape: HighlightShape;
  }> = [
    {
      id: "step_flagship_1",
      position: 0,
      title: "Start from your live deployment console",
      description:
        "Click New Pipeline to trigger a guided walkthrough directly from your real product UI — no static screenshots or messy Loom retakes.",
      image_url: "/samples/slide-1.svg",
      hotspot_x: 82,
      hotspot_y: 16,
      zoom: 1.0,
      tooltip_placement: "left",
      highlight_shape: "pulse",
    },
    {
      id: "step_flagship_2",
      position: 1,
      title: "Connect a Git repository with one click",
      description:
        "Guyde smoothly zooms into the exact control your buyer needs to see, anchoring the tooltip automatically so nothing gets clipped.",
      image_url: "/samples/slide-2.svg",
      hotspot_x: 34,
      hotspot_y: 44,
      zoom: 1.45,
      tooltip_placement: "right",
      highlight_shape: "pulse",
    },
    {
      id: "step_flagship_3",
      position: 2,
      title: "Configure zero-downtime edge regions",
      description:
        "Highlight complex configuration steps without overwhelming visitors. Keyboard shortcuts (← → Space) let power users fly through.",
      image_url: "/samples/slide-3.svg",
      hotspot_x: 64,
      hotspot_y: 52,
      zoom: 1.55,
      tooltip_placement: "left",
      highlight_shape: "ring",
    },
    {
      id: "step_flagship_4",
      position: 3,
      title: "Inspect real-time step funnel drop-off",
      description:
        "Every embedded demo records viewer starts, per-step retention, completions, and CTA conversion right inside your own SQLite or Postgres database.",
      image_url: "/samples/slide-4.svg",
      hotspot_x: 49,
      hotspot_y: 63,
      zoom: 1.35,
      tooltip_placement: "top",
      highlight_shape: "beacon",
    },
    {
      id: "step_flagship_5",
      position: 4,
      title: "Ship anywhere with a single embed snippet",
      description:
        "Copy the responsive iframe or lightweight embed.js script into your landing page, docs, or sales follow-up — and watch conversions climb.",
      image_url: "/samples/slide-5.svg",
      hotspot_x: 74,
      hotspot_y: 72,
      zoom: 1.4,
      tooltip_placement: "left",
      highlight_shape: "pulse",
    },
  ];

  const insertStep = db.prepare(
    `INSERT INTO steps (
      id, demo_id, position, title, description, image_url,
      hotspot_x, hotspot_y, zoom, tooltip_placement, highlight_shape, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const s of flagshipSteps) {
    insertStep.run(
      s.id,
      flagshipId,
      s.position,
      s.title,
      s.description,
      s.image_url,
      s.hotspot_x,
      s.hotspot_y,
      s.zoom,
      s.tooltip_placement,
      s.highlight_shape,
      now,
      now
    );
  }

  // Seed realistic funnel analytics for the flagship demo (64 viewer sessions)
  const insertEvent = db.prepare(
    `INSERT INTO analytics_events (
      id, demo_id, step_id, step_index, session_id, event_type, referrer, user_agent, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const funnelCounts = [64, 57, 49, 41, 35];
  const completionsCount = 31;
  const ctaCount = 14;

  const insertFunnelTx = db.transaction(() => {
    for (let i = 0; i < 64; i++) {
      const sid = `seed_session_${String(i + 1).padStart(3, "0")}`;
      const ts = new Date(Date.now() - (64 - i) * 3600 * 1000).toISOString();
      insertEvent.run(
        `ev_v_${i}`,
        flagshipId,
        flagshipSteps[0].id,
        0,
        sid,
        "view",
        "https://news.ycombinator.com",
        "Mozilla/5.0",
        ts
      );
      for (let stepIdx = 0; stepIdx < flagshipSteps.length; stepIdx++) {
        if (i < funnelCounts[stepIdx]) {
          insertEvent.run(
            `ev_s_${i}_${stepIdx}`,
            flagshipId,
            flagshipSteps[stepIdx].id,
            stepIdx,
            sid,
            "step_view",
            "https://news.ycombinator.com",
            "Mozilla/5.0",
            ts
          );
        }
      }
      if (i < completionsCount) {
        insertEvent.run(
          `ev_c_${i}`,
          flagshipId,
          flagshipSteps[flagshipSteps.length - 1].id,
          flagshipSteps.length - 1,
          sid,
          "complete",
          "https://news.ycombinator.com",
          "Mozilla/5.0",
          ts
        );
      }
      if (i < ctaCount) {
        insertEvent.run(
          `ev_cta_${i}`,
          flagshipId,
          null,
          flagshipSteps.length - 1,
          sid,
          "cta_click",
          "https://news.ycombinator.com",
          "Mozilla/5.0",
          ts
        );
      }
    }
  });
  insertFunnelTx();

  // Seed a second sample demo for multi-demo studio workspace
  const secondId = "demo_onboarding_02";
  db.prepare(
    `INSERT INTO demos (
      id, slug, title, description, accent_color, show_watermark,
      cta_title, cta_description, cta_button_label, cta_url, is_published, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    secondId,
    "chrome-capture-tour",
    "Chrome Extension 3-Step Capture Tour",
    "How to record any web app with click coordinates and auto-import straight into Guyde Studio",
    "#38BDF8",
    1,
    "Load the Chrome Extension in 30 seconds",
    "Point it at your self-hosted Guyde URL and record real browser sessions.",
    "View Docs on GitHub",
    "https://github.com/jh1nresh/guyde",
    1,
    now,
    now
  );

  insertStep.run(
    "step_second_1",
    secondId,
    0,
    "Open any live app tab & hit Record",
    "The Manifest V3 extension captures crisp visible tab screenshots every time you click an interactive element.",
    "/samples/slide-2.svg",
    34,
    44,
    1.3,
    "right",
    "pulse",
    now,
    now
  );
  insertStep.run(
    "step_second_2",
    secondId,
    1,
    "Hotspots snap to your exact click coordinates",
    "Click (x%, y%) coordinates and button labels are extracted automatically so you skip manual positioning.",
    "/samples/slide-3.svg",
    64,
    52,
    1.5,
    "left",
    "ring",
    now,
    now
  );
  insertStep.run(
    "step_second_3",
    secondId,
    2,
    "Upload directly to Guyde Studio",
    "Hit Upload in the popup to create an editable demo via /api/demos/import-capture and grab your embed code.",
    "/samples/slide-5.svg",
    74,
    72,
    1.35,
    "top",
    "beacon",
    now,
    now
  );
}

interface RawDemoRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  show_watermark: number;
  cta_title: string;
  cta_description: string;
  cta_button_label: string;
  cta_url: string;
  is_published: number;
  created_at: string;
  updated_at: string;
}

function mapDemoRow(row: RawDemoRow): Demo {
  return {
    ...row,
    show_watermark: Boolean(row.show_watermark),
    is_published: Boolean(row.is_published),
  };
}

export function listDemos(): DemoSummary[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM demos ORDER BY created_at ASC")
    .all() as RawDemoRow[];

  return rows.map((row) => {
    const demo = mapDemoRow(row);
    const steps = db
      .prepare("SELECT id, position, title FROM steps WHERE demo_id = ? ORDER BY position ASC")
      .all(demo.id) as Pick<DemoStep, "id" | "position" | "title">[];
    const events = db
      .prepare(
        "SELECT session_id, event_type, step_id, step_index FROM analytics_events WHERE demo_id = ?"
      )
      .all(demo.id) as Pick<
      AnalyticsEventRecord,
      "session_id" | "event_type" | "step_id" | "step_index"
    >[];
    const funnel = computeFunnelMetrics(demo.id, steps, events);

    return {
      ...demo,
      step_count: steps.length,
      view_count: funnel.totalViews,
      completion_rate: funnel.completionRate,
    };
  });
}

export function getDemoById(id: string): DemoWithSteps | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM demos WHERE id = ?").get(id) as RawDemoRow | undefined;
  if (!row) return null;
  const steps = db
    .prepare("SELECT * FROM steps WHERE demo_id = ? ORDER BY position ASC")
    .all(row.id) as DemoStep[];
  return {
    ...mapDemoRow(row),
    steps,
  };
}

export function getDemoBySlug(slug: string): DemoWithSteps | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM demos WHERE slug = ?").get(slug) as RawDemoRow | undefined;
  if (!row) return null;
  const steps = db
    .prepare("SELECT * FROM steps WHERE demo_id = ? ORDER BY position ASC")
    .all(row.id) as DemoStep[];
  return {
    ...mapDemoRow(row),
    steps,
  };
}

export function isSlugTaken(slug: string, excludeDemoId?: string): boolean {
  const db = getDb();
  const row = excludeDemoId
    ? (db.prepare("SELECT id FROM demos WHERE slug = ? AND id != ?").get(slug, excludeDemoId) as
        | { id: string }
        | undefined)
    : (db.prepare("SELECT id FROM demos WHERE slug = ?").get(slug) as { id: string } | undefined);
  return Boolean(row);
}

export function createDemo(input: {
  slug: string;
  title: string;
  description: string;
  accent_color: string;
  cta_title: string;
  cta_description: string;
  cta_button_label: string;
  cta_url: string;
  initialSteps?: Array<{
    title: string;
    description: string;
    image_url: string;
    hotspot_x: number;
    hotspot_y: number;
    zoom: number;
    tooltip_placement: TooltipPlacement;
    highlight_shape: HighlightShape;
  }>;
}): DemoWithSteps {
  const db = getDb();
  const id = `demo_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO demos (
        id, slug, title, description, accent_color, show_watermark,
        cta_title, cta_description, cta_button_label, cta_url, is_published, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      id,
      input.slug,
      input.title,
      input.description,
      input.accent_color,
      input.cta_title,
      input.cta_description,
      input.cta_button_label,
      input.cta_url,
      now,
      now
    );

    if (input.initialSteps && input.initialSteps.length > 0) {
      const stmt = db.prepare(
        `INSERT INTO steps (
          id, demo_id, position, title, description, image_url,
          hotspot_x, hotspot_y, zoom, tooltip_placement, highlight_shape, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      input.initialSteps.forEach((s, idx) => {
        const stepId = `step_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
        stmt.run(
          stepId,
          id,
          idx,
          s.title,
          s.description,
          s.image_url,
          s.hotspot_x,
          s.hotspot_y,
          s.zoom,
          s.tooltip_placement,
          s.highlight_shape,
          now,
          now
        );
      });
    }
  });

  tx();
  return getDemoById(id)!;
}

export function updateDemo(
  id: string,
  patch: Partial<{
    slug: string;
    title: string;
    description: string;
    accent_color: string;
    show_watermark: boolean;
    cta_title: string;
    cta_description: string;
    cta_button_label: string;
    cta_url: string;
    is_published: boolean;
  }>
): DemoWithSteps | null {
  const db = getDb();
  const existing = getDemoById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE demos SET
      slug = ?,
      title = ?,
      description = ?,
      accent_color = ?,
      show_watermark = ?,
      cta_title = ?,
      cta_description = ?,
      cta_button_label = ?,
      cta_url = ?,
      is_published = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.slug ?? existing.slug,
    patch.title ?? existing.title,
    patch.description ?? existing.description,
    patch.accent_color ?? existing.accent_color,
    patch.show_watermark !== undefined ? (patch.show_watermark ? 1 : 0) : existing.show_watermark ? 1 : 0,
    patch.cta_title ?? existing.cta_title,
    patch.cta_description ?? existing.cta_description,
    patch.cta_button_label ?? existing.cta_button_label,
    patch.cta_url ?? existing.cta_url,
    patch.is_published !== undefined ? (patch.is_published ? 1 : 0) : existing.is_published ? 1 : 0,
    now,
    id
  );

  return getDemoById(id);
}

export function deleteDemo(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM demos WHERE id = ?").run(id);
  return result.changes > 0;
}

export function createStep(
  demoId: string,
  input: {
    title: string;
    description: string;
    image_url: string;
    hotspot_x: number;
    hotspot_y: number;
    zoom: number;
    tooltip_placement: TooltipPlacement;
    highlight_shape: HighlightShape;
    position?: number;
  }
): DemoStep | null {
  const db = getDb();
  const demo = getDemoById(demoId);
  if (!demo) return null;

  const id = `step_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const now = new Date().toISOString();
  const position =
    input.position !== undefined ? Math.min(input.position, demo.steps.length) : demo.steps.length;

  const tx = db.transaction(() => {
    if (position < demo.steps.length) {
      db.prepare(
        "UPDATE steps SET position = position + 1 WHERE demo_id = ? AND position >= ?"
      ).run(demoId, position);
    }

    db.prepare(
      `INSERT INTO steps (
        id, demo_id, position, title, description, image_url,
        hotspot_x, hotspot_y, zoom, tooltip_placement, highlight_shape, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      demoId,
      position,
      input.title,
      input.description,
      input.image_url,
      input.hotspot_x,
      input.hotspot_y,
      input.zoom,
      input.tooltip_placement,
      input.highlight_shape,
      now,
      now
    );

    db.prepare("UPDATE demos SET updated_at = ? WHERE id = ?").run(now, demoId);
  });

  tx();
  return db.prepare("SELECT * FROM steps WHERE id = ?").get(id) as DemoStep;
}

export function updateStep(
  demoId: string,
  stepId: string,
  patch: Partial<{
    title: string;
    description: string;
    image_url: string;
    hotspot_x: number;
    hotspot_y: number;
    zoom: number;
    tooltip_placement: TooltipPlacement;
    highlight_shape: HighlightShape;
  }>
): DemoStep | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM steps WHERE id = ? AND demo_id = ?")
    .get(stepId, demoId) as DemoStep | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE steps SET
      title = ?,
      description = ?,
      image_url = ?,
      hotspot_x = ?,
      hotspot_y = ?,
      zoom = ?,
      tooltip_placement = ?,
      highlight_shape = ?,
      updated_at = ?
     WHERE id = ? AND demo_id = ?`
  ).run(
    patch.title ?? existing.title,
    patch.description ?? existing.description,
    patch.image_url ?? existing.image_url,
    patch.hotspot_x ?? existing.hotspot_x,
    patch.hotspot_y ?? existing.hotspot_y,
    patch.zoom ?? existing.zoom,
    patch.tooltip_placement ?? existing.tooltip_placement,
    patch.highlight_shape ?? existing.highlight_shape,
    now,
    stepId,
    demoId
  );

  db.prepare("UPDATE demos SET updated_at = ? WHERE id = ?").run(now, demoId);
  return db.prepare("SELECT * FROM steps WHERE id = ?").get(stepId) as DemoStep;
}

export function deleteStep(demoId: string, stepId: string): boolean {
  const db = getDb();
  const tx = db.transaction(() => {
    const res = db
      .prepare("DELETE FROM steps WHERE id = ? AND demo_id = ?")
      .run(stepId, demoId);
    if (res.changes === 0) return false;

    const remaining = db
      .prepare("SELECT id FROM steps WHERE demo_id = ? ORDER BY position ASC")
      .all(demoId) as Array<{ id: string }>;
    const updatePos = db.prepare("UPDATE steps SET position = ? WHERE id = ?");
    remaining.forEach((row, idx) => updatePos.run(idx, row.id));
    db.prepare("UPDATE demos SET updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      demoId
    );
    return true;
  });

  return tx();
}

export function reorderSteps(demoId: string, orderedStepIds: string[]): DemoStep[] | null {
  const db = getDb();
  const demo = getDemoById(demoId);
  if (!demo) return null;

  const existingIds = new Set(demo.steps.map((s) => s.id));
  if (
    orderedStepIds.length !== existingIds.size ||
    orderedStepIds.some((id) => !existingIds.has(id))
  ) {
    return null;
  }

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    const stmt = db.prepare("UPDATE steps SET position = ?, updated_at = ? WHERE id = ? AND demo_id = ?");
    orderedStepIds.forEach((stepId, idx) => {
      stmt.run(idx, now, stepId, demoId);
    });
    db.prepare("UPDATE demos SET updated_at = ? WHERE id = ?").run(now, demoId);
  });

  tx();
  return db
    .prepare("SELECT * FROM steps WHERE demo_id = ? ORDER BY position ASC")
    .all(demoId) as DemoStep[];
}

export function recordAnalyticsEvent(input: {
  demoId: string;
  stepId: string | null;
  stepIndex: number;
  sessionId: string;
  eventType: AnalyticsEventType;
  referrer: string;
  userAgent: string;
}): AnalyticsEventRecord {
  const db = getDb();
  const id = `ev_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO analytics_events (
      id, demo_id, step_id, step_index, session_id, event_type, referrer, user_agent, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.demoId,
    input.stepId,
    input.stepIndex,
    input.sessionId,
    input.eventType,
    input.referrer,
    input.userAgent,
    now
  );

  return {
    id,
    demo_id: input.demoId,
    step_id: input.stepId,
    step_index: input.stepIndex,
    session_id: input.sessionId,
    event_type: input.eventType,
    referrer: input.referrer,
    user_agent: input.userAgent,
    created_at: now,
  };
}

export function getDemoFunnelAnalytics(demoId: string) {
  const db = getDb();
  const demo = getDemoById(demoId);
  if (!demo) return null;

  const events = db
    .prepare(
      "SELECT id, demo_id, step_id, step_index, session_id, event_type, referrer, user_agent, created_at FROM analytics_events WHERE demo_id = ? ORDER BY created_at ASC"
    )
    .all(demoId) as AnalyticsEventRecord[];

  return computeFunnelMetrics(demoId, demo.steps, events);
}

export function createApiTokenRecord(input: {
  name: string;
  tokenHash: string;
  tokenPrefix: string;
}): ApiTokenSummary {
  const db = getDb();
  const id = `tok_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO api_tokens (id, name, token_hash, token_prefix, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, NULL)`
  ).run(id, input.name, input.tokenHash, input.tokenPrefix, now);

  return {
    id,
    name: input.name,
    token_prefix: input.tokenPrefix,
    created_at: now,
    last_used_at: null,
  };
}

export function listApiTokens(): ApiTokenSummary[] {
  const db = getDb();
  return db
    .prepare("SELECT id, name, token_prefix, created_at, last_used_at FROM api_tokens ORDER BY created_at DESC")
    .all() as ApiTokenSummary[];
}

export function findApiTokenByHash(tokenHash: string): { id: string; name: string } | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, name FROM api_tokens WHERE token_hash = ?")
    .get(tokenHash) as { id: string; name: string } | undefined;
  return row ?? null;
}

export function touchApiTokenUsage(id: string): void {
  const db = getDb();
  db.prepare("UPDATE api_tokens SET last_used_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    id
  );
}

export function deleteApiToken(id: string): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM api_tokens WHERE id = ?").run(id);
  return res.changes > 0;
}
