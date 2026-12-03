export type TooltipPlacement = "auto" | "top" | "bottom" | "left" | "right";
export type HighlightShape = "pulse" | "ring" | "beacon";
export type AnalyticsEventType = "view" | "step_view" | "complete" | "cta_click";

export interface DemoStep {
  id: string;
  demo_id: string;
  position: number;
  title: string;
  description: string;
  image_url: string;
  hotspot_x: number;
  hotspot_y: number;
  zoom: number;
  tooltip_placement: TooltipPlacement;
  highlight_shape: HighlightShape;
  created_at: string;
  updated_at: string;
}

export interface Demo {
  id: string;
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
  created_at: string;
  updated_at: string;
}

export interface DemoWithSteps extends Demo {
  steps: DemoStep[];
}

export interface DemoSummary extends Demo {
  step_count: number;
  view_count: number;
  completion_rate: number;
}

export interface AnalyticsEventRecord {
  id: string;
  demo_id: string;
  step_id: string | null;
  step_index: number;
  session_id: string;
  event_type: AnalyticsEventType;
  referrer: string;
  user_agent: string;
  created_at: string;
}

export interface StepFunnelEntry {
  stepId: string;
  stepIndex: number;
  title: string;
  views: number;
  reachedCount: number;
  retentionRate: number;
  dropOffCount: number;
  dropOffRate: number;
}

export interface DemoFunnelAnalytics {
  demoId: string;
  totalViews: number;
  completions: number;
  completionRate: number;
  ctaClicks: number;
  ctaClickRate: number;
  steps: StepFunnelEntry[];
}

export interface ApiTokenSummary {
  id: string;
  name: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}
