import type { AnalyticsEventRecord, DemoFunnelAnalytics, DemoStep, StepFunnelEntry } from "./types";

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

/** Builds bounded, monotonic StepFunnelEntry[] from pre-aggregated counts. */
export function buildFunnelFromCounts(
  demoId: string,
  steps: Pick<DemoStep, "id" | "position" | "title">[],
  totalViews: number,
  rawCompletions: number,
  rawCtaClicks: number,
  reachedByStep: number[]
): DemoFunnelAnalytics {
  const ordered = [...steps].sort((a, b) => a.position - b.position);
  const views = Math.max(0, Math.trunc(totalViews));
  const completions = Math.min(Math.max(0, Math.trunc(rawCompletions)), views);
  const ctaClicks = Math.min(Math.max(0, Math.trunc(rawCtaClicks)), views);

  // Enforce monotonic non-increasing reachedCount <= views
  const reached: number[] = new Array(ordered.length);
  for (let i = 0; i < ordered.length; i++) {
    const raw = Math.min(Math.max(0, Math.trunc(reachedByStep[i] ?? 0)), views);
    reached[i] = i === 0 ? raw : Math.min(reached[i - 1], raw);
  }

  const stepEntries: StepFunnelEntry[] = ordered.map((step, idx) => {
    const r = reached[idx];
    const nextReached = idx < ordered.length - 1 ? reached[idx + 1] : completions;
    const dropOffCount = Math.max(0, r - nextReached);
    return {
      stepId: step.id,
      stepIndex: idx,
      title: step.title,
      views: r,
      reachedCount: r,
      retentionRate: views > 0 ? clampPercent((r / views) * 100) : 0,
      dropOffCount,
      dropOffRate: r > 0 ? clampPercent((dropOffCount / r) * 100) : 0,
    };
  });

  return {
    demoId,
    totalViews: views,
    completions,
    completionRate: views > 0 ? clampPercent((completions / views) * 100) : 0,
    ctaClicks,
    ctaClickRate: views > 0 ? clampPercent((ctaClicks / views) * 100) : 0,
    steps: stepEntries,
  };
}

/**
 * Pure deterministic funnel calculation over raw events.
 * Uses O(events + steps) histogram prefix-sum instead of O(steps * sessions).
 */
export function computeFunnelMetrics(
  demoId: string,
  steps: Pick<DemoStep, "id" | "position" | "title">[],
  events: Pick<AnalyticsEventRecord, "session_id" | "event_type" | "step_id" | "step_index">[]
): DemoFunnelAnalytics {
  const ordered = [...steps].sort((a, b) => a.position - b.position);
  const stepCount = ordered.length;
  const stepIndexById = new Map<string, number>();
  for (let i = 0; i < stepCount; i++) stepIndexById.set(ordered[i].id, i);

  const viewers = new Set<string>();
  const completed = new Set<string>();
  const cta = new Set<string>();
  const maxStepBySession = new Map<string, number>();

  for (const ev of events) {
    const sid = ev.session_id?.trim();
    if (!sid) continue;

    if (ev.event_type === "view") {
      viewers.add(sid);
      if (stepCount > 0 && !maxStepBySession.has(sid)) maxStepBySession.set(sid, 0);
    } else if (ev.event_type === "step_view") {
      viewers.add(sid);
      const idx =
        ev.step_id && stepIndexById.has(ev.step_id)
          ? stepIndexById.get(ev.step_id)!
          : Number.isInteger(ev.step_index)
          ? ev.step_index
          : -1;
      if (idx >= 0 && idx < stepCount && idx > (maxStepBySession.get(sid) ?? -1)) {
        maxStepBySession.set(sid, idx);
      }
    } else if (ev.event_type === "complete") {
      viewers.add(sid);
      completed.add(sid);
      if (stepCount > 0) maxStepBySession.set(sid, stepCount - 1);
    } else if (ev.event_type === "cta_click") {
      viewers.add(sid);
      cta.add(sid);
    }
  }

  // O(sessions + steps) reverse suffix sum
  const buckets = new Array<number>(stepCount).fill(0);
  for (const m of maxStepBySession.values()) {
    if (m >= 0 && m < stepCount) buckets[m]++;
  }
  const reached = new Array<number>(stepCount).fill(0);
  let acc = 0;
  for (let i = stepCount - 1; i >= 0; i--) {
    acc += buckets[i];
    reached[i] = acc;
  }

  return buildFunnelFromCounts(demoId, ordered, viewers.size, completed.size, cta.size, reached);
}
