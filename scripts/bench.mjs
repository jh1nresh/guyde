#!/usr/bin/env node
/**
 * Guyde Hot-Path Performance Benchmark
 * Measures real latency (avg ms, p95 ms) and throughput (ops/sec) on:
 *  1. Demo loading with steps (getDemoBySlug)
 *  2. Step-funnel analytics aggregation across 6,000+ viewer events
 *  3. Analytics event ingestion (demo lookup + recordAnalyticsEvent)
 *  4. Demo listing (6 demos + 6,000+ events) & step reordering
 *
 * Usage: node scripts/bench.mjs [--json]
 */
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import { performance } from "perf_hooks";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

function loadTsModule(relPath) {
  const res = esbuild.buildSync({
    entryPoints: [path.join(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    external: ["better-sqlite3", "next", "next/*"],
    alias: {
      "@": path.join(rootDir, "src"),
      "@ee": path.join(rootDir, "ee"),
    },
    logLevel: "silent",
  });
  const mod = { exports: {} };
  const localRequire = createRequire(path.join(rootDir, "package.json"));
  const fn = new Function("require", "exports", "module", "__filename", "__dirname", res.outputFiles[0].text);
  fn(localRequire, mod.exports, mod, path.join(rootDir, relPath), path.dirname(path.join(rootDir, relPath)));
  return mod.exports;
}

function measure(name, iterations, fn) {
  // Warmup
  const warmup = Math.min(5, Math.max(1, Math.floor(iterations / 20)));
  for (let i = 0; i < warmup; i++) fn(i);

  const samples = new Float64Array(iterations);
  const startAll = performance.now();
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    fn(i);
    samples[i] = performance.now() - t0;
  }
  const totalMs = performance.now() - startAll;
  samples.sort();
  const avgMs = totalMs / iterations;
  const p50Ms = samples[Math.floor(iterations * 0.5)];
  const p95Ms = samples[Math.min(iterations - 1, Math.floor(iterations * 0.95))];
  const opsSec = (iterations / totalMs) * 1000;

  return { name, iterations, totalMs, avgMs, p50Ms, p95Ms, opsSec };
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "guyde-bench-db-"));
process.env.GUYDE_DB_PATH = path.join(tmpDir, "bench.db");

const dbMod = loadTsModule("src/lib/db.ts");

try {
  dbMod.resetDbForTesting();
  const db = dbMod.getDb();

  // Create 4 additional demos (6 total with 2 seeded)
  const extraDemos = [];
  for (let d = 0; d < 4; d++) {
    const created = dbMod.createDemo({
      slug: `bench-demo-${d + 1}`,
      title: `Benchmark Demo ${d + 1}`,
      description: "Benchmark walkthrough",
      accent_color: "#38BDF8",
      cta_title: "Try now",
      cta_description: "Start free",
      cta_button_label: "Start",
      cta_url: "https://example.com",
      initialSteps: Array.from({ length: 5 }, (_, idx) => ({
        title: `Step ${idx + 1}`,
        description: `Description for step ${idx + 1}`,
        image_url: `/samples/slide-${(idx % 5) + 1}.svg`,
        hotspot_x: 20 + idx * 15,
        hotspot_y: 25 + idx * 10,
        zoom: 1.25,
        tooltip_placement: "auto",
        highlight_shape: "pulse",
      })),
    });
    extraDemos.push(created);
  }

  const flagship = dbMod.getDemoBySlug("demo");
  const stepIds = flagship.steps.map((s) => s.id);

  // Seed 6,000+ viewer events on flagship demo (1,500 sessions, realistic funnel + duplicates)
  const insertEv = db.prepare(
    `INSERT INTO analytics_events (
      id, demo_id, step_id, step_index, session_id, event_type, referrer, user_agent, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const baseTs = Date.now() - 86400_000;
  let seededEvents = 0;
  const seedTx = db.transaction(() => {
    for (let s = 0; s < 1500; s++) {
      const sid = `bench_sess_${s}`;
      const ts = new Date(baseTs + s * 1000).toISOString();
      insertEv.run(`bev_v_${s}`, flagship.id, stepIds[0], 0, sid, "view", "", "bench", ts);
      seededEvents++;
      const reach = s % 5; // 0..4
      for (let k = 0; k <= reach; k++) {
        insertEv.run(`bev_s_${s}_${k}`, flagship.id, stepIds[k], k, sid, "step_view", "", "bench", ts);
        seededEvents++;
        if (s % 4 === 0 && k === reach) {
          // Duplicate step_view from same session
          insertEv.run(`bev_sd_${s}_${k}`, flagship.id, stepIds[k], k, sid, "step_view", "", "bench", ts);
          seededEvents++;
        }
      }
      if (reach === 4) {
        insertEv.run(`bev_c_${s}`, flagship.id, stepIds[4], 4, sid, "complete", "", "bench", ts);
        seededEvents++;
        if (s % 2 === 0) {
          insertEv.run(`bev_cta_${s}`, flagship.id, null, 4, sid, "cta_click", "", "bench", ts);
          seededEvents++;
        }
      }
    }
  });
  seedTx();

  // Verify analytics sanity before timing
  const checkFunnel = dbMod.getDemoFunnelAnalytics(flagship.id);
  if (!checkFunnel || checkFunnel.totalViews < 1500 || checkFunnel.completionRate > 100) {
    throw new Error(`Invalid funnel check: ${JSON.stringify(checkFunnel)}`);
  }

  // 1. Demo loading with steps (/api/demos/[slug] DB path)
  const rLoad = measure("demo_load_by_slug", 2000, () => {
    const d = dbMod.getDemoBySlug("demo");
    if (!d || d.steps.length !== 5) throw new Error("load failed");
  });

  // 2a. Step-funnel analytics aggregation across 6,000+ events (materialized cache + rowid check)
  const rFunnel = measure("funnel_analytics_6k_events", 200, () => {
    const f = dbMod.getDemoFunnelAnalytics(flagship.id);
    if (!f || f.steps.length !== 5) throw new Error("funnel failed");
  });

  // 2b. Cold SQL covering-index GROUP BY aggregation (no cache)
  const rFunnelCold =
    typeof dbMod.computeDemoFunnelUncached === "function"
      ? measure("funnel_analytics_6k_cold_sql", 50, () => {
          const f = dbMod.computeDemoFunnelUncached(flagship.id);
          if (!f || f.steps.length !== 5) throw new Error("cold funnel failed");
        })
      : null;

  // 3. Analytics event ingestion (/api/analytics/event DB path)
  const ingestFn =
    typeof dbMod.ingestAnalyticsEventByTarget === "function"
      ? (i) =>
          dbMod.ingestAnalyticsEventByTarget({
            demoId: flagship.id,
            stepId: stepIds[i % 5],
            stepIndex: i % 5,
            sessionId: `ingest_sess_${i}`,
            eventType: "step_view",
            referrer: "https://guyde.jeezlabs.io",
            userAgent: "Mozilla/5.0",
          })
      : (i) => {
          const demo = dbMod.getDemoById(flagship.id);
          const validStepId = demo.steps.find((s) => s.id === stepIds[i % 5])?.id ?? null;
          dbMod.recordAnalyticsEvent({
            demoId: demo.id,
            stepId: validStepId,
            stepIndex: i % 5,
            sessionId: `ingest_sess_${i}`,
            eventType: "step_view",
            referrer: "https://guyde.jeezlabs.io",
            userAgent: "Mozilla/5.0",
          });
        };
  const rIngest = measure("analytics_event_ingest", 500, ingestFn);

  // 4a. Demo listing across 6 demos + 6,500+ events
  const rList = measure("list_demos_6_demos_6k_events", 100, () => {
    const list = dbMod.listDemos();
    if (list.length !== 6) throw new Error("list failed");
  });

  // 4b. Step reordering
  const reorderTarget = extraDemos[0];
  const origIds = reorderTarget.steps.map((s) => s.id);
  const revIds = [...origIds].reverse();
  const rReorder = measure("reorder_steps_5_steps", 300, (i) => {
    const res = dbMod.reorderSteps(reorderTarget.id, i % 2 === 0 ? revIds : origIds);
    if (!res || res.length !== 5) throw new Error("reorder failed");
  });

  const results = [rLoad, rFunnel, ...(rFunnelCold ? [rFunnelCold] : []), rIngest, rList, rReorder];

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ seededEvents, results }, null, 2));
  } else {
    console.log(`Guyde Benchmark (seeded ${seededEvents} events on flagship demo, 6 demos total)\n`);
    console.log(
      "Benchmark".padEnd(32) +
        "Iters".padStart(7) +
        "Avg (ms)".padStart(12) +
        "p95 (ms)".padStart(12) +
        "Ops/sec".padStart(14)
    );
    console.log("-".repeat(77));
    for (const r of results) {
      console.log(
        r.name.padEnd(32) +
          String(r.iterations).padStart(7) +
          r.avgMs.toFixed(4).padStart(12) +
          r.p95Ms.toFixed(4).padStart(12) +
          Math.round(r.opsSec).toLocaleString().padStart(14)
      );
    }
  }
} finally {
  dbMod.resetDbForTesting();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
