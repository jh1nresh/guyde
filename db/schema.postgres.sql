-- Guyde PostgreSQL Production Schema
-- Compatible with PostgreSQL 15+ (Supabase, Neon, RDS, Docker Compose)

CREATE TABLE IF NOT EXISTS demos (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#38BDF8',
  show_watermark BOOLEAN NOT NULL DEFAULT TRUE,
  cta_title TEXT NOT NULL DEFAULT '',
  cta_description TEXT NOT NULL DEFAULT '',
  cta_button_label TEXT NOT NULL DEFAULT '',
  cta_url TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS steps (
  id TEXT PRIMARY KEY,
  demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  hotspot_x DOUBLE PRECISION NOT NULL CHECK (hotspot_x >= 0 AND hotspot_x <= 100),
  hotspot_y DOUBLE PRECISION NOT NULL CHECK (hotspot_y >= 0 AND hotspot_y <= 100),
  zoom DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (zoom >= 1.0 AND zoom <= 3.0),
  tooltip_placement TEXT NOT NULL DEFAULT 'auto' CHECK (tooltip_placement IN ('auto', 'top', 'bottom', 'left', 'right')),
  highlight_shape TEXT NOT NULL DEFAULT 'pulse' CHECK (highlight_shape IN ('pulse', 'ring', 'beacon')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_steps_demo_position ON steps(demo_id, position);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  demo_id TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
  step_id TEXT REFERENCES steps(id) ON DELETE SET NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  session_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'step_view', 'complete', 'cta_click')),
  referrer TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_demo_created ON analytics_events(demo_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_demo_session ON analytics_events(demo_id, session_id, event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_funnel ON analytics_events(demo_id, step_index, event_type, session_id);

CREATE TABLE IF NOT EXISTS api_tokens (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ
);
