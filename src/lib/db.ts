import Database from "better-sqlite3";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import type {
  AnalyticsEventRecord, AnalyticsEventType, ApiTokenSummary, Demo,
  DemoFunnelAnalytics, DemoStep, DemoSummary, DemoWithSteps, HighlightShape, TooltipPlacement,
} from "./types";
import { buildFunnelFromCounts, clampPercent } from "./analytics";
import { clampHotspotCoord, clampZoom } from "./validation";

type RawDemoRow = Omit<Demo, "show_watermark" | "is_published"> & {
  show_watermark: number;
  is_published: number;
};

type StepInput = Pick<
  DemoStep,
  "title" | "description" | "image_url" | "hotspot_x" | "hotspot_y" | "zoom" | "tooltip_placement" | "highlight_shape"
>;

type Stmts = ReturnType<typeof buildStatements>;

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;
let cachedEnvDbPath: string | undefined;
let cachedEnvVercel: string | undefined;
let stmts: Stmts | null = null;
const demoMetaCache = new Map<string, { id: string; slug: string; stepCount: number; stepIds: Set<string> }>();

const uid = (prefix: string, bytes = 6) => `${prefix}_${crypto.randomBytes(bytes).toString("hex")}`;

export function getDbPath(): string {
  const defaultPath = process.env.VERCEL
    ? path.join("/tmp", "guyde", "guyde.db")
    : path.join(process.cwd(), "data", "guyde.db");
  const configured = process.env.GUYDE_DB_PATH || defaultPath;
  return configured === ":memory:" ? ":memory:" : path.resolve(configured);
}

export function resetDbForTesting(): void {
  if (dbInstance) {
    try { dbInstance.close(); } catch { /* ignore */ }
    dbInstance = currentDbPath = stmts = null;
    cachedEnvDbPath = cachedEnvVercel = undefined;
  }
  demoMetaCache.clear();
}

function buildStatements(db: Database.Database) {
  return {
    demoById: db.prepare("SELECT * FROM demos WHERE id = ?"),
    demoBySlug: db.prepare("SELECT * FROM demos WHERE slug = ?"),
    stepsByDemo: db.prepare("SELECT * FROM steps WHERE demo_id = ? ORDER BY position ASC"),
    stepLiteByDemo: db.prepare("SELECT id, position, title FROM steps WHERE demo_id = ? ORDER BY position ASC"),
    stepById: db.prepare("SELECT * FROM steps WHERE id = ?"),
    stepByIdDemo: db.prepare("SELECT * FROM steps WHERE id = ? AND demo_id = ?"),
    stepIdsByDemo: db.prepare("SELECT id FROM steps WHERE demo_id = ? ORDER BY position ASC"),
    stepCountByDemo: db.prepare("SELECT COUNT(*) AS count FROM steps WHERE demo_id = ?"),
    slugTaken: db.prepare("SELECT id FROM demos WHERE slug = ?"),
    slugTakenExcl: db.prepare("SELECT id FROM demos WHERE slug = ? AND id != ?"),
    insertDemo: db.prepare(
      `INSERT INTO demos (id,slug,title,description,accent_color,show_watermark,cta_title,cta_description,cta_button_label,cta_url,is_published,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ),
    updateDemo: db.prepare(
      `UPDATE demos SET slug=?,title=?,description=?,accent_color=?,show_watermark=?,cta_title=?,cta_description=?,cta_button_label=?,cta_url=?,is_published=?,updated_at=? WHERE id=?`
    ),
    deleteDemo: db.prepare("DELETE FROM demos WHERE id = ?"),
    touchDemo: db.prepare("UPDATE demos SET updated_at = ? WHERE id = ?"),
    shiftSteps: db.prepare("UPDATE steps SET position = position + 1 WHERE demo_id = ? AND position >= ?"),
    insertStep: db.prepare(
      `INSERT INTO steps (id,demo_id,position,title,description,image_url,hotspot_x,hotspot_y,zoom,tooltip_placement,highlight_shape,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ),
    updateStep: db.prepare(
      `UPDATE steps SET title=?,description=?,image_url=?,hotspot_x=?,hotspot_y=?,zoom=?,tooltip_placement=?,highlight_shape=?,updated_at=? WHERE id=? AND demo_id=?`
    ),
    updateStepPos: db.prepare("UPDATE steps SET position = ? WHERE id = ?"),
    updateStepPosTs: db.prepare("UPDATE steps SET position = ?, updated_at = ? WHERE id = ? AND demo_id = ?"),
    deleteStep: db.prepare("DELETE FROM steps WHERE id = ? AND demo_id = ?"),
    insertEvent: db.prepare(
      `INSERT INTO analytics_events (id,demo_id,step_id,step_index,session_id,event_type,referrer,user_agent,created_at) VALUES (?,?,?,?,?,?,?,?,?)`
    ),
    maxEventRowid: db.prepare(
      "SELECT COALESCE((SELECT rowid FROM analytics_events INDEXED BY idx_analytics_demo_id WHERE demo_id = ? ORDER BY rowid DESC LIMIT 1), 0) AS max_rowid"
    ),
    funnelSqlAgg: db.prepare(
      `WITH per_session AS (
         SELECT e.session_id AS sid,
           MAX(CASE WHEN e.event_type='complete' THEN 1 ELSE 0 END) AS completed,
           MAX(CASE WHEN e.event_type='cta_click' THEN 1 ELSE 0 END) AS clicked_cta,
           MAX(CASE
             WHEN e.event_type='complete' THEN CASE WHEN @stepCount>0 THEN @stepCount-1 ELSE -1 END
             WHEN e.event_type='step_view' THEN COALESCE(
               s.position,
               CASE WHEN e.step_index>=0 AND e.step_index<@stepCount AND e.step_index=CAST(e.step_index AS INTEGER) THEN e.step_index ELSE -1 END
             )
             WHEN e.event_type='view' THEN CASE WHEN @stepCount>0 THEN 0 ELSE -1 END
             ELSE -1
           END) AS max_step
         FROM analytics_events e INDEXED BY idx_analytics_funnel
         LEFT JOIN steps s ON s.id = e.step_id AND s.demo_id = e.demo_id
         WHERE e.demo_id = @demoId AND e.session_id != '' AND trim(e.session_id) != ''
         GROUP BY e.session_id
       )
       SELECT max_step, COUNT(*) AS cnt, SUM(completed) AS completions, SUM(clicked_cta) AS cta_clicks
       FROM per_session GROUP BY max_step`
    ),
    getFunnelCache: db.prepare("SELECT * FROM demo_funnel_cache WHERE demo_id = ?"),
    upsertFunnelCache: db.prepare(
      `INSERT OR REPLACE INTO demo_funnel_cache (demo_id,max_event_rowid,steps_sig,total_views,completions,cta_clicks,reached_json) VALUES (?,?,?,?,?,?,?)`
    ),
    listDemosWithCache: db.prepare(
      `SELECT d.*, COALESCE(sc.cnt,0) AS step_count,
         fc.max_event_rowid AS cached_rowid, fc.total_views AS cached_views, fc.completions AS cached_completions,
         COALESCE((SELECT rowid FROM analytics_events e INDEXED BY idx_analytics_demo_id WHERE e.demo_id=d.id ORDER BY rowid DESC LIMIT 1),0) AS latest_rowid
       FROM demos d
       LEFT JOIN (SELECT demo_id, COUNT(*) AS cnt FROM steps GROUP BY demo_id) sc ON sc.demo_id = d.id
       LEFT JOIN demo_funnel_cache fc ON fc.demo_id = d.id
       ORDER BY d.created_at ASC`
    ),
    insertToken: db.prepare("INSERT INTO api_tokens (id,name,token_hash,token_prefix,created_at,last_used_at) VALUES (?,?,?,?,?,NULL)"),
    listTokens: db.prepare("SELECT id,name,token_prefix,created_at,last_used_at FROM api_tokens ORDER BY created_at DESC"),
    findTokenByHash: db.prepare("SELECT id,name FROM api_tokens WHERE token_hash = ?"),
    touchToken: db.prepare("UPDATE api_tokens SET last_used_at = ? WHERE id = ?"),
    deleteToken: db.prepare("DELETE FROM api_tokens WHERE id = ?"),
  };
}

export function getDb(): Database.Database {
  if (dbInstance && process.env.GUYDE_DB_PATH === cachedEnvDbPath && process.env.VERCEL === cachedEnvVercel) {
    return dbInstance;
  }
  const targetPath = getDbPath();
  if (dbInstance && currentDbPath === targetPath) {
    cachedEnvDbPath = process.env.GUYDE_DB_PATH;
    cachedEnvVercel = process.env.VERCEL;
    return dbInstance;
  }
  if (dbInstance) { try { dbInstance.close(); } catch { /* ignore */ } }
  if (targetPath !== ":memory:") fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const db = new Database(targetPath);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("foreign_keys = ON");
  db.pragma("temp_store = MEMORY");
  db.pragma("cache_size = -16000");

  initSchema(db);
  dbInstance = db;
  currentDbPath = targetPath;
  cachedEnvDbPath = process.env.GUYDE_DB_PATH;
  cachedEnvVercel = process.env.VERCEL;
  stmts = buildStatements(db);
  seedIfEmpty(db, stmts);
  return db;
}

const getStmts = (): Stmts =>
  stmts && process.env.GUYDE_DB_PATH === cachedEnvDbPath && process.env.VERCEL === cachedEnvVercel
    ? stmts
    : (getDb(), stmts!);

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS demos (
      id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', accent_color TEXT NOT NULL DEFAULT '#38BDF8',
      show_watermark INTEGER NOT NULL DEFAULT 1, cta_title TEXT NOT NULL DEFAULT '',
      cta_description TEXT NOT NULL DEFAULT '', cta_button_label TEXT NOT NULL DEFAULT '',
      cta_url TEXT NOT NULL DEFAULT '', is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS steps (
      id TEXT PRIMARY KEY, demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      position INTEGER NOT NULL CHECK (position >= 0), title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL,
      hotspot_x REAL NOT NULL CHECK (hotspot_x >= 0 AND hotspot_x <= 100),
      hotspot_y REAL NOT NULL CHECK (hotspot_y >= 0 AND hotspot_y <= 100),
      zoom REAL NOT NULL DEFAULT 1.0 CHECK (zoom >= 1.0 AND zoom <= 3.0),
      tooltip_placement TEXT NOT NULL DEFAULT 'auto', highlight_shape TEXT NOT NULL DEFAULT 'pulse',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_steps_demo_position ON steps(demo_id, position);
    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY, demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
      step_id TEXT REFERENCES steps(id) ON DELETE SET NULL, step_index INTEGER NOT NULL DEFAULT 0,
      session_id TEXT NOT NULL, event_type TEXT NOT NULL,
      referrer TEXT NOT NULL DEFAULT '', user_agent TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_funnel ON analytics_events(demo_id, step_index, event_type, session_id, step_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_demo_id ON analytics_events(demo_id);
    CREATE TABLE IF NOT EXISTS demo_funnel_cache (
      demo_id TEXT PRIMARY KEY REFERENCES demos(id) ON DELETE CASCADE,
      max_event_rowid INTEGER NOT NULL, steps_sig TEXT NOT NULL,
      total_views INTEGER NOT NULL, completions INTEGER NOT NULL, cta_clicks INTEGER NOT NULL, reached_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS api_tokens (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL, created_at TEXT NOT NULL, last_used_at TEXT
    );
  `);
}

type SeedStep = [string, number, string, string, string, number, number, number, TooltipPlacement, HighlightShape];

const FLAGSHIP_STEPS: SeedStep[] = [
  ["step_flagship_1", 0, "Start from your live deployment console", "Click New Pipeline to trigger a guided walkthrough directly from your real product UI — no static screenshots or messy Loom retakes.", "/samples/slide-1.svg", 82, 16, 1.0, "left", "pulse"],
  ["step_flagship_2", 1, "Connect a Git repository with one click", "Guyde smoothly zooms into the exact control your buyer needs to see, anchoring the tooltip automatically so nothing gets clipped.", "/samples/slide-2.svg", 34, 44, 1.45, "right", "pulse"],
  ["step_flagship_3", 2, "Configure zero-downtime edge regions", "Highlight complex configuration steps without overwhelming visitors. Keyboard shortcuts (← → Space) let power users fly through.", "/samples/slide-3.svg", 64, 52, 1.55, "left", "ring"],
  ["step_flagship_4", 3, "Inspect real-time step funnel drop-off", "Every embedded demo records viewer starts, per-step retention, completions, and CTA conversion right inside your own SQLite or Postgres database.", "/samples/slide-4.svg", 49, 63, 1.35, "top", "beacon"],
  ["step_flagship_5", 4, "Ship anywhere with a single embed snippet", "Copy the responsive iframe or lightweight embed.js script into your landing page, docs, or sales follow-up — and watch conversions climb.", "/samples/slide-5.svg", 74, 72, 1.4, "left", "pulse"],
];

const SECOND_STEPS: SeedStep[] = [
  ["step_second_1", 0, "Open any live app tab & hit Record", "The Manifest V3 extension captures crisp visible tab screenshots every time you click an interactive element.", "/samples/slide-2.svg", 34, 44, 1.3, "right", "pulse"],
  ["step_second_2", 1, "Hotspots snap to your exact click coordinates", "Click (x%, y%) coordinates and button labels are extracted automatically so you skip manual positioning.", "/samples/slide-3.svg", 64, 52, 1.5, "left", "ring"],
  ["step_second_3", 2, "Upload directly to Guyde Studio", "Hit Upload in the popup to create an editable demo via /api/demos/import-capture and grab your embed code.", "/samples/slide-5.svg", 74, 72, 1.35, "top", "beacon"],
];

function seedIfEmpty(db: Database.Database, s: Stmts): void {
  if ((db.prepare("SELECT COUNT(*) as count FROM demos").get() as { count: number }).count > 0) return;
  const now = new Date().toISOString();
  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || (process.env.VERCEL ? "https://guyde.jeezlabs.io" : "http://localhost:3103");
  const flagshipId = "demo_flagship_01";
  const secondId = "demo_onboarding_02";
  const funnelCounts = [64, 57, 49, 41, 35];

  db.transaction(() => {
    s.insertDemo.run(flagshipId, "demo", "Deploy Edge Pipelines in 60 Seconds", "See how teams capture, annotate, and embed interactive product walkthroughs with Guyde — zero seat tax", "#38BDF8", 1, "Build your first interactive demo in 2 minutes", "Self-host free under AGPL-3.0 or launch on Guyde Cloud Pro for $25/mo flat.", "Open Guyde Studio", `${origin}/studio`, 1, now, now);
    for (const st of FLAGSHIP_STEPS) s.insertStep.run(st[0], flagshipId, st[1], st[2], st[3], st[4], st[5], st[6], st[7], st[8], st[9], now, now);
    for (let i = 0; i < 64; i++) {
      const sid = `seed_session_${String(i + 1).padStart(3, "0")}`;
      const ts = new Date(Date.now() - (64 - i) * 3600_000).toISOString();
      s.insertEvent.run(`ev_v_${i}`, flagshipId, FLAGSHIP_STEPS[0][0], 0, sid, "view", "https://news.ycombinator.com", "Mozilla/5.0", ts);
      for (let k = 0; k < FLAGSHIP_STEPS.length; k++) {
        if (i < funnelCounts[k]) s.insertEvent.run(`ev_s_${i}_${k}`, flagshipId, FLAGSHIP_STEPS[k][0], k, sid, "step_view", "https://news.ycombinator.com", "Mozilla/5.0", ts);
      }
      if (i < 31) s.insertEvent.run(`ev_c_${i}`, flagshipId, FLAGSHIP_STEPS[4][0], 4, sid, "complete", "https://news.ycombinator.com", "Mozilla/5.0", ts);
      if (i < 14) s.insertEvent.run(`ev_cta_${i}`, flagshipId, null, 4, sid, "cta_click", "https://news.ycombinator.com", "Mozilla/5.0", ts);
    }
    s.insertDemo.run(secondId, "chrome-capture-tour", "Chrome Extension 3-Step Capture Tour", "How to record any web app with click coordinates and auto-import straight into Guyde Studio", "#38BDF8", 1, "Load the Chrome Extension in 30 seconds", "Point it at your self-hosted Guyde URL and record real browser sessions.", "View Docs on GitHub", "https://github.com/jh1nresh/guyde", 1, now, now);
    for (const st of SECOND_STEPS) s.insertStep.run(st[0], secondId, st[1], st[2], st[3], st[4], st[5], st[6], st[7], st[8], st[9], now, now);
  })();
}

const mapDemoRow = (row: RawDemoRow): Demo => ({ ...row, show_watermark: Boolean(row.show_watermark), is_published: Boolean(row.is_published) });
const stepsSignature = (steps: Pick<DemoStep, "id" | "position">[]) => steps.map((s) => `${s.id}:${s.position}`).join(",");

function computeFunnelSqlInternal(s: Stmts, demoId: string, steps: Pick<DemoStep, "id" | "position" | "title">[]) {
  const stepCount = steps.length;
  const rows = s.funnelSqlAgg.all({ demoId, stepCount }) as Array<{ max_step: number; cnt: number; completions: number; cta_clicks: number }>;
  let totalViews = 0, completions = 0, ctaClicks = 0;
  const buckets = new Array<number>(stepCount).fill(0);
  for (const r of rows) {
    totalViews += r.cnt;
    completions += r.completions ?? 0;
    ctaClicks += r.cta_clicks ?? 0;
    if (r.max_step >= 0 && r.max_step < stepCount) buckets[r.max_step] += r.cnt;
  }
  const reached = new Array<number>(stepCount).fill(0);
  for (let i = stepCount - 1, acc = 0; i >= 0; i--) reached[i] = acc += buckets[i];
  return { analytics: buildFunnelFromCounts(demoId, steps, totalViews, completions, ctaClicks, reached), reached };
}

export function computeDemoFunnelUncached(demoId: string): DemoFunnelAnalytics | null {
  const s = getStmts();
  if (!s.demoById.get(demoId)) return null;
  return computeFunnelSqlInternal(s, demoId, s.stepLiteByDemo.all(demoId) as Pick<DemoStep, "id" | "position" | "title">[]).analytics;
}

export function getDemoFunnelAnalytics(demoId: string): DemoFunnelAnalytics | null {
  const s = getStmts();
  if (!s.demoById.get(demoId)) return null;
  const steps = s.stepLiteByDemo.all(demoId) as Pick<DemoStep, "id" | "position" | "title">[];
  const sig = stepsSignature(steps);
  const { max_rowid: latestRowid } = s.maxEventRowid.get(demoId) as { max_rowid: number };
  const cached = s.getFunnelCache.get(demoId) as { max_event_rowid: number; steps_sig: string; total_views: number; completions: number; cta_clicks: number; reached_json: string } | undefined;
  if (cached && cached.max_event_rowid === latestRowid && cached.steps_sig === sig) {
    return buildFunnelFromCounts(demoId, steps, cached.total_views, cached.completions, cached.cta_clicks, JSON.parse(cached.reached_json));
  }
  const { analytics, reached } = computeFunnelSqlInternal(s, demoId, steps);
  s.upsertFunnelCache.run(demoId, latestRowid, sig, analytics.totalViews, analytics.completions, analytics.ctaClicks, JSON.stringify(reached));
  return analytics;
}

export function listDemos(): DemoSummary[] {
  const rows = getStmts().listDemosWithCache.all() as Array<
    RawDemoRow & { step_count: number; cached_rowid: number | null; cached_views: number | null; cached_completions: number | null; latest_rowid: number }
  >;
  return rows.map(({ step_count, cached_rowid, cached_views, cached_completions, latest_rowid, ...base }) => {
    let viewCount = 0, completions = 0;
    if (latest_rowid > 0) {
      if (cached_rowid === latest_rowid && cached_views !== null && cached_completions !== null) {
        viewCount = cached_views;
        completions = cached_completions;
      } else {
        const funnel = getDemoFunnelAnalytics(base.id)!;
        viewCount = funnel.totalViews;
        completions = funnel.completions;
      }
    }
    return {
      ...mapDemoRow(base),
      step_count,
      view_count: viewCount,
      completion_rate: viewCount > 0 ? clampPercent((Math.min(completions, viewCount) / viewCount) * 100) : 0,
    };
  });
}

const hydrateDemo = (s: Stmts, row: RawDemoRow | undefined): DemoWithSteps | null =>
  row ? { ...mapDemoRow(row), steps: s.stepsByDemo.all(row.id) as DemoStep[] } : null;

export const getDemoById = (id: string) => hydrateDemo(getStmts(), getStmts().demoById.get(id) as RawDemoRow | undefined);
export const getDemoBySlug = (slug: string) => hydrateDemo(getStmts(), getStmts().demoBySlug.get(slug) as RawDemoRow | undefined);
export const getDemoByIdOrSlug = (idOrSlug: string) => getDemoById(idOrSlug) ?? getDemoBySlug(idOrSlug);
export const isSlugTaken = (slug: string, excludeDemoId?: string) =>
  Boolean(excludeDemoId ? getStmts().slugTakenExcl.get(slug, excludeDemoId) : getStmts().slugTaken.get(slug));

export function createDemo(input: Pick<Demo, "slug" | "title" | "description" | "accent_color" | "cta_title" | "cta_description" | "cta_button_label" | "cta_url"> & { initialSteps?: StepInput[] }): DemoWithSteps {
  const db = getDb(), s = getStmts(), id = uid("demo"), now = new Date().toISOString();
  db.transaction(() => {
    s.insertDemo.run(id, input.slug, input.title, input.description, input.accent_color, 1, input.cta_title, input.cta_description, input.cta_button_label, input.cta_url, 1, now, now);
    input.initialSteps?.forEach((st, idx) =>
      s.insertStep.run(uid("step"), id, idx, st.title, st.description, st.image_url, clampHotspotCoord(st.hotspot_x), clampHotspotCoord(st.hotspot_y), clampZoom(st.zoom), st.tooltip_placement, st.highlight_shape, now, now)
    );
  })();
  demoMetaCache.clear();
  return getDemoById(id)!;
}

export function updateDemo(id: string, patch: Partial<Omit<Demo, "id" | "created_at" | "updated_at">>): DemoWithSteps | null {
  const s = getStmts(), existing = getDemoById(id);
  if (!existing) return null;
  s.updateDemo.run(
    patch.slug ?? existing.slug, patch.title ?? existing.title, patch.description ?? existing.description,
    patch.accent_color ?? existing.accent_color, (patch.show_watermark ?? existing.show_watermark) ? 1 : 0,
    patch.cta_title ?? existing.cta_title, patch.cta_description ?? existing.cta_description,
    patch.cta_button_label ?? existing.cta_button_label, patch.cta_url ?? existing.cta_url,
    (patch.is_published ?? existing.is_published) ? 1 : 0, new Date().toISOString(), id
  );
  demoMetaCache.clear();
  return getDemoById(id);
}

export function deleteDemo(id: string): boolean {
  const ok = getStmts().deleteDemo.run(id).changes > 0;
  if (ok) demoMetaCache.clear();
  return ok;
}

export function createStep(demoId: string, input: StepInput & { position?: number }): DemoStep | null {
  const db = getDb(), s = getStmts();
  if (!s.demoById.get(demoId)) return null;
  const id = uid("step"), now = new Date().toISOString();
  const { count } = s.stepCountByDemo.get(demoId) as { count: number };
  const rawPos = input.position !== undefined && Number.isFinite(input.position) ? Math.trunc(input.position) : count;
  const position = Math.max(0, Math.min(rawPos, count));
  db.transaction(() => {
    if (position < count) s.shiftSteps.run(demoId, position);
    s.insertStep.run(id, demoId, position, input.title, input.description, input.image_url, clampHotspotCoord(input.hotspot_x), clampHotspotCoord(input.hotspot_y), clampZoom(input.zoom), input.tooltip_placement, input.highlight_shape, now, now);
    s.touchDemo.run(now, demoId);
  })();
  demoMetaCache.clear();
  return s.stepById.get(id) as DemoStep;
}

export function updateStep(demoId: string, stepId: string, patch: Partial<StepInput>): DemoStep | null {
  const s = getStmts(), existing = s.stepByIdDemo.get(stepId, demoId) as DemoStep | undefined;
  if (!existing) return null;
  const now = new Date().toISOString();
  s.updateStep.run(
    patch.title ?? existing.title, patch.description ?? existing.description, patch.image_url ?? existing.image_url,
    patch.hotspot_x !== undefined ? clampHotspotCoord(patch.hotspot_x) : existing.hotspot_x,
    patch.hotspot_y !== undefined ? clampHotspotCoord(patch.hotspot_y) : existing.hotspot_y,
    patch.zoom !== undefined ? clampZoom(patch.zoom) : existing.zoom,
    patch.tooltip_placement ?? existing.tooltip_placement, patch.highlight_shape ?? existing.highlight_shape,
    now, stepId, demoId
  );
  s.touchDemo.run(now, demoId);
  return s.stepById.get(stepId) as DemoStep;
}

export function deleteStep(demoId: string, stepId: string): boolean {
  const db = getDb(), s = getStmts();
  const ok = db.transaction(() => {
    if (s.deleteStep.run(stepId, demoId).changes === 0) return false;
    (s.stepIdsByDemo.all(demoId) as Array<{ id: string }>).forEach((r, idx) => s.updateStepPos.run(idx, r.id));
    s.touchDemo.run(new Date().toISOString(), demoId);
    return true;
  })();
  if (ok) demoMetaCache.clear();
  return ok;
}

export function reorderSteps(demoId: string, orderedStepIds: string[]): DemoStep[] | null {
  const db = getDb(), s = getStmts();
  if (!s.demoById.get(demoId)) return null;
  const existingIds = new Set((s.stepIdsByDemo.all(demoId) as Array<{ id: string }>).map((r) => r.id));
  if (orderedStepIds.length !== existingIds.size || new Set(orderedStepIds).size !== existingIds.size || orderedStepIds.some((id) => !existingIds.has(id))) {
    return null;
  }
  const now = new Date().toISOString();
  db.transaction(() => {
    orderedStepIds.forEach((stepId, idx) => s.updateStepPosTs.run(idx, now, stepId, demoId));
    s.touchDemo.run(now, demoId);
  })();
  return s.stepsByDemo.all(demoId) as DemoStep[];
}

export function recordAnalyticsEvent(input: {
  demoId: string; stepId: string | null; stepIndex: number;
  sessionId: string; eventType: AnalyticsEventType; referrer: string; userAgent: string;
}): AnalyticsEventRecord {
  const id = uid("ev", 7), now = new Date().toISOString(), sid = input.sessionId.trim();
  getStmts().insertEvent.run(id, input.demoId, input.stepId, input.stepIndex, sid, input.eventType, input.referrer, input.userAgent, now);
  return { id, demo_id: input.demoId, step_id: input.stepId, step_index: input.stepIndex, session_id: sid, event_type: input.eventType, referrer: input.referrer, user_agent: input.userAgent, created_at: now };
}

export function ingestAnalyticsEventByTarget(input: {
  demoId?: string; slug?: string; stepId?: string | null; stepIndex: number;
  sessionId: string; eventType: AnalyticsEventType; referrer: string; userAgent: string;
}): AnalyticsEventRecord | null {
  const key = input.demoId ? `id:${input.demoId}` : input.slug ? `slug:${input.slug}` : "";
  if (!key) return null;
  let meta = demoMetaCache.get(key);
  if (!meta) {
    const d = input.demoId ? getDemoById(input.demoId) : input.slug ? getDemoBySlug(input.slug) : null;
    if (!d) return null;
    meta = { id: d.id, slug: d.slug, stepCount: d.steps.length, stepIds: new Set(d.steps.map((st) => st.id)) };
    if (demoMetaCache.size > 128) demoMetaCache.clear();
    demoMetaCache.set(`id:${d.id}`, meta);
    demoMetaCache.set(`slug:${d.slug}`, meta);
  }
  return recordAnalyticsEvent({
    demoId: meta.id,
    stepId: input.stepId && meta.stepIds.has(input.stepId) ? input.stepId : null,
    stepIndex: Math.min(Math.max(0, Math.trunc(input.stepIndex)), Math.max(0, meta.stepCount - 1)),
    sessionId: input.sessionId, eventType: input.eventType, referrer: input.referrer, userAgent: input.userAgent,
  });
}

export function createApiTokenRecord(input: { name: string; tokenHash: string; tokenPrefix: string }): ApiTokenSummary {
  const id = uid("tok"), now = new Date().toISOString();
  getStmts().insertToken.run(id, input.name, input.tokenHash, input.tokenPrefix, now);
  return { id, name: input.name, token_prefix: input.tokenPrefix, created_at: now, last_used_at: null };
}

export const listApiTokens = (): ApiTokenSummary[] => getStmts().listTokens.all() as ApiTokenSummary[];
export const findApiTokenByHash = (tokenHash: string) =>
  (getStmts().findTokenByHash.get(tokenHash) as { id: string; name: string } | undefined) ?? null;
export const touchApiTokenUsage = (id: string) => { getStmts().touchToken.run(new Date().toISOString(), id); };
export const deleteApiToken = (id: string) => getStmts().deleteToken.run(id).changes > 0;
