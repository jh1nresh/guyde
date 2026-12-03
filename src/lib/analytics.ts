import type { AnalyticsEventRecord, DemoFunnelAnalytics, DemoStep, StepFunnelEntry } from "./types";

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(100, Math.max(0, value));
  return Math.round(clamped * 10) / 10;
}

/**
 * Pure deterministic funnel calculation.
 * Guarantees invariants:
 * - totalViews >= 0
 * - reachedCount is monotonically non-increasing across steps (0 <= reached[i+1] <= reached[i] <= totalViews)
 * - 0 <= completions <= totalViews
 * - 0 <= completionRate <= 100
 * - 0 <= retentionRate <= 100 and 0 <= dropOffRate <= 100 for every step
 * - 0 <= ctaClickRate <= 100
 */
export function computeFunnelMetrics(
  demoId: string,
  steps: Pick<DemoStep, "id" | "position" | "title">[],
  events: Pick<AnalyticsEventRecord, "session_id" | "event_type" | "step_id" | "step_index">[]
): DemoFunnelAnalytics {
  const orderedSteps = [...steps].sort((a, b) => a.position - b.position);
  const stepIndexById = new Map<string, number>();
  orderedSteps.forEach((step, idx) => {
    stepIndexById.set(step.id, idx);
  });

  // Track unique sessions
  const viewerSessions = new Set<string>();
  const completedSessions = new Set<string>();
  const ctaSessions = new Set<string>();
  const stepDirectViewSessions = new Map<number, Set<string>>();
  const sessionMaxStepReached = new Map<string, number>();

  for (let i = 0; i < orderedSteps.length; i++) {
    stepDirectViewSessions.set(i, new Set());
  }

  for (const ev of events) {
    if (!ev.session_id) continue;

    if (ev.event_type === "view") {
      viewerSessions.add(ev.session_id);
      if (orderedSteps.length > 0 && !sessionMaxStepReached.has(ev.session_id)) {
        sessionMaxStepReached.set(ev.session_id, 0);
      }
    } else if (ev.event_type === "step_view") {
      viewerSessions.add(ev.session_id);
      const resolvedIdx =
        ev.step_id && stepIndexById.has(ev.step_id)
          ? stepIndexById.get(ev.step_id)!
          : ev.step_index;
      if (resolvedIdx >= 0 && resolvedIdx < orderedSteps.length) {
        stepDirectViewSessions.get(resolvedIdx)?.add(ev.session_id);
        const prevMax = sessionMaxStepReached.get(ev.session_id) ?? -1;
        if (resolvedIdx > prevMax) {
          sessionMaxStepReached.set(ev.session_id, resolvedIdx);
        }
      }
    } else if (ev.event_type === "complete") {
      viewerSessions.add(ev.session_id);
      completedSessions.add(ev.session_id);
      if (orderedSteps.length > 0) {
        sessionMaxStepReached.set(ev.session_id, orderedSteps.length - 1);
      }
    } else if (ev.event_type === "cta_click") {
      viewerSessions.add(ev.session_id);
      ctaSessions.add(ev.session_id);
    }
  }

  const totalViews = viewerSessions.size;
  const completions = Math.min(completedSessions.size, totalViews);
  const completionRate = totalViews > 0 ? clampPercent((completions / totalViews) * 100) : 0;
  const ctaClicks = ctaSessions.size;
  const ctaClickRate = totalViews > 0 ? clampPercent((ctaClicks / totalViews) * 100) : 0;

  // Monotonic funnel: a session that reached step k has reached all steps 0..k
  const stepEntries: StepFunnelEntry[] = orderedSteps.map((step, idx) => {
    let reachedCount = 0;
    for (const maxReached of sessionMaxStepReached.values()) {
      if (maxReached >= idx) {
        reachedCount++;
      }
    }
    const directViews = stepDirectViewSessions.get(idx)?.size ?? 0;
    const retentionRate = totalViews > 0 ? clampPercent((reachedCount / totalViews) * 100) : 0;

    return {
      stepId: step.id,
      stepIndex: idx,
      title: step.title,
      views: Math.max(directViews, reachedCount),
      reachedCount,
      retentionRate,
      dropOffCount: 0,
      dropOffRate: 0,
    };
  });

  // Compute step-to-step drop-off (between step i and step i+1, or final step to completion)
  for (let i = 0; i < stepEntries.length; i++) {
    const current = stepEntries[i];
    const nextReached =
      i < stepEntries.length - 1 ? stepEntries[i + 1].reachedCount : completions;
    const dropOffCount = Math.max(0, current.reachedCount - nextReached);
    current.dropOffCount = dropOffCount;
    current.dropOffRate =
      current.reachedCount > 0 ? clampPercent((dropOffCount / current.reachedCount) * 100) : 0;
  }

  return {
    demoId,
    totalViews,
    completions,
    completionRate,
    ctaClicks,
    ctaClickRate,
    steps: stepEntries,
  };
}
