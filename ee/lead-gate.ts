import { resolveEnterpriseEntitlements } from "./license";

export interface LeadCaptureGateConfig {
  enabled: boolean;
  triggerBeforeStep: number;
  headline: string;
  requireWorkEmail: boolean;
  webhookUrl?: string;
}

export interface LeadGateEvaluation {
  shouldBlock: boolean;
  reason?: string;
}

/**
 * Commercial Lead-Capture Gate boundary (gate step N behind email capture).
 * Community edition never blocks viewers; Pro/Enterprise enables step-N gating.
 */
export function evaluateLeadCaptureGate(
  config: LeadCaptureGateConfig | null | undefined,
  targetStepIndex: number,
  alreadyCaptured: boolean
): LeadGateEvaluation {
  if (!config || !config.enabled || alreadyCaptured) {
    return { shouldBlock: false };
  }

  const entitlements = resolveEnterpriseEntitlements();
  if (!entitlements.features.leadCaptureGate) {
    return {
      shouldBlock: false,
      reason: "Lead-capture gating requires Guyde Cloud Pro ($25/mo) or Enterprise.",
    };
  }

  return {
    shouldBlock: targetStepIndex >= config.triggerBeforeStep,
  };
}
