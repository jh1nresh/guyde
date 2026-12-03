import { resolveEnterpriseEntitlements } from "./license";

export interface VoiceoverSynthesisRequest {
  demoId: string;
  stepId: string;
  scriptText: string;
  voiceId?: string;
  locale?: string;
}

export interface VoiceoverSynthesisResult {
  enabled: boolean;
  audioUrl?: string;
  durationMs?: number;
  reason?: string;
}

export interface VoiceoverProvider {
  synthesize(req: VoiceoverSynthesisRequest): Promise<VoiceoverSynthesisResult>;
}

/**
 * Commercial AI Voiceover narration hook (Guyde Cloud Pro / Enterprise).
 * In Community edition, returns a graceful disabled response without throwing.
 */
export const voiceoverHook: VoiceoverProvider = {
  async synthesize(req: VoiceoverSynthesisRequest): Promise<VoiceoverSynthesisResult> {
    const entitlements = resolveEnterpriseEntitlements();
    if (!entitlements.features.aiVoiceover) {
      return {
        enabled: false,
        reason: "AI voiceover narration requires Guyde Cloud Pro ($25/mo) or an Enterprise license.",
      };
    }

    // Enterprise provider integration point (ElevenLabs / OpenAI TTS / Google Cloud TTS)
    return {
      enabled: true,
      durationMs: Math.max(1500, req.scriptText.length * 65),
      reason: "Voiceover hook licensed and ready for configured TTS provider.",
    };
  },
};
