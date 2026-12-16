-- =============================================================================
-- GenZone — Hero 3D Scroll Configuration
-- File: 18_hero_scroll3d.sql
-- Additive, idempotent seed for hero.scroll3d in site_config (published + draft).
-- Requires: 07_site_config.sql (site_config table & RLS policies).
-- Safe to re-run: ON CONFLICT DO NOTHING preserves any existing admin edits.
-- =============================================================================

-- Ensure site_config exists in case 07_site_config.sql was not run first
CREATE TABLE IF NOT EXISTS site_config (
  key        TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  value      JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, status)
);

-- Seed published hero.scroll3d config (keeps existing edits untouched)
INSERT INTO site_config (key, status, value, updated_at)
VALUES (
  'hero.scroll3d',
  'published',
  '{
    "enabled": true,
    "preset": "fly-through",
    "intensity": 85,
    "depth": 800,
    "perspective": 1200,
    "scrollLengthVh": 250,
    "wordStagger": 0.055,
    "rotationAmount": 10,
    "fadeAmount": 1,
    "blurAmount": 6,
    "mouseTiltEnabled": true,
    "mouseTiltStrength": 3.5,
    "mobileMode": "light",
    "spring": {
      "stiffness": 120,
      "damping": 24,
      "mass": 0.35
    },
    "layers": {
      "glow": {
        "zStart": -120,
        "zEnd": 180,
        "speed": 0.35,
        "fadeStart": 0.35,
        "fadeEnd": 0.88,
        "scaleEnd": 1.25,
        "blurMax": 0
      },
      "logo": {
        "zStart": 0,
        "zEnd": 460,
        "speed": 0.88,
        "fadeStart": 0.44,
        "fadeEnd": 0.84,
        "scaleEnd": 1.35,
        "blurMax": 5
      },
      "words": {
        "zStart": 0,
        "zEnd": 720,
        "speed": 1.0,
        "fadeStart": 0.48,
        "fadeEnd": 0.88,
        "scaleEnd": 1.18,
        "blurMax": 6
      },
      "sparkles": {
        "zStart": 100,
        "zEnd": 960,
        "speed": 1.35,
        "fadeStart": 0.22,
        "fadeEnd": 0.66,
        "scaleEnd": 2.1,
        "blurMax": 4
      },
      "nextSection": {
        "zStart": -600,
        "zEnd": 0,
        "scaleStart": 0.9,
        "scaleEnd": 1,
        "fadeStart": 0.56,
        "fadeEnd": 0.95
      }
    }
  }'::jsonb,
  now()
)
ON CONFLICT (key, status) DO NOTHING;

-- Seed matching draft row for first-time Admin edits
INSERT INTO site_config (key, status, value, updated_at)
VALUES (
  'hero.scroll3d',
  'draft',
  '{
    "enabled": true,
    "preset": "fly-through",
    "intensity": 85,
    "depth": 800,
    "perspective": 1200,
    "scrollLengthVh": 250,
    "wordStagger": 0.055,
    "rotationAmount": 10,
    "fadeAmount": 1,
    "blurAmount": 6,
    "mouseTiltEnabled": true,
    "mouseTiltStrength": 3.5,
    "mobileMode": "light",
    "spring": {
      "stiffness": 120,
      "damping": 24,
      "mass": 0.35
    },
    "layers": {
      "glow": {
        "zStart": -120,
        "zEnd": 180,
        "speed": 0.35,
        "fadeStart": 0.35,
        "fadeEnd": 0.88,
        "scaleEnd": 1.25,
        "blurMax": 0
      },
      "logo": {
        "zStart": 0,
        "zEnd": 460,
        "speed": 0.88,
        "fadeStart": 0.44,
        "fadeEnd": 0.84,
        "scaleEnd": 1.35,
        "blurMax": 5
      },
      "words": {
        "zStart": 0,
        "zEnd": 720,
        "speed": 1.0,
        "fadeStart": 0.48,
        "fadeEnd": 0.88,
        "scaleEnd": 1.18,
        "blurMax": 6
      },
      "sparkles": {
        "zStart": 100,
        "zEnd": 960,
        "speed": 1.35,
        "fadeStart": 0.22,
        "fadeEnd": 0.66,
        "scaleEnd": 2.1,
        "blurMax": 4
      },
      "nextSection": {
        "zStart": -600,
        "zEnd": 0,
        "scaleStart": 0.9,
        "scaleEnd": 1,
        "fadeStart": 0.56,
        "fadeEnd": 0.95
      }
    }
  }'::jsonb,
  now()
)
ON CONFLICT (key, status) DO NOTHING;
