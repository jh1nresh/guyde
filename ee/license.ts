import crypto from "crypto";

export type LicenseTier = "community" | "pro" | "enterprise";

export interface EnterpriseEntitlements {
  tier: LicenseTier;
  valid: boolean;
  features: {
    removeWatermark: boolean;
    customDomains: boolean;
    aiVoiceover: boolean;
    leadCaptureGate: boolean;
    teamWorkspaces: boolean;
  };
}

const COMMUNITY_ENTITLEMENTS: EnterpriseEntitlements = {
  tier: "community",
  valid: false,
  features: {
    removeWatermark: false,
    customDomains: false,
    aiVoiceover: false,
    leadCaptureGate: false,
    teamWorkspaces: false,
  },
};

/**
 * Evaluates GUYDE_LICENSE_KEY against the Open-Core license boundary.
 * Community edition (AGPL-3.0) includes the complete Studio, Player,
 * Analytics Funnel, and Chrome Extension. Pro/Enterprise keys unlock
 * commercial features such as watermark removal, custom domains,
 * AI voiceover narration, lead-capture gates, and multi-seat workspaces.
 */
export function resolveEnterpriseEntitlements(
  licenseKey: string | undefined = process.env.GUYDE_LICENSE_KEY
): EnterpriseEntitlements {
  if (!licenseKey || typeof licenseKey !== "string") {
    return COMMUNITY_ENTITLEMENTS;
  }

  const trimmed = licenseKey.trim();
  // Format: guyde_(pro|ent)_<payload>.<hmac-hex>
  const match = /^guyde_(pro|ent)_([a-zA-Z0-9_-]{8,64})\.([a-f0-9]{16,64})$/.exec(trimmed);
  if (!match) {
    return COMMUNITY_ENTITLEMENTS;
  }

  const [, rawTier, payload, signature] = match;
  const signingKey = process.env.GUYDE_LICENSE_PUBLIC_SALT || "guyde-ee-v1-boundary";
  const expected = crypto
    .createHmac("sha256", signingKey)
    .update(`${rawTier}:${payload}`)
    .digest("hex")
    .slice(0, signature.length);

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return COMMUNITY_ENTITLEMENTS;
  }

  if (rawTier === "ent") {
    return {
      tier: "enterprise",
      valid: true,
      features: {
        removeWatermark: true,
        customDomains: true,
        aiVoiceover: true,
        leadCaptureGate: true,
        teamWorkspaces: true,
      },
    };
  }

  return {
    tier: "pro",
    valid: true,
    features: {
      removeWatermark: true,
      customDomains: true,
      aiVoiceover: true,
      leadCaptureGate: true,
      teamWorkspaces: false,
    },
  };
}

export function canRemoveWatermark(
  licenseKey: string | undefined = process.env.GUYDE_LICENSE_KEY
): boolean {
  return resolveEnterpriseEntitlements(licenseKey).features.removeWatermark;
}
