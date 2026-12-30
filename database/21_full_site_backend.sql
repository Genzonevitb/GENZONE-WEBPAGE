-- =============================================================================
-- GenZone — Complete Site CMS & Runtime Backend
-- File: 21_full_site_backend.sql
--
-- Additive & idempotent: safe to re-run on BOTH TEST and LIVE Supabase projects.
-- Never drops, renames, or overwrites existing tables, columns, or edited rows.
-- Review carefully before applying in the Supabase SQL Editor.
-- =============================================================================

-- ─────────────────────────────────────────────
-- 1. ENSURE site_config EXISTS + RLS POLICIES + API GRANTS
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.site_config (
  key        TEXT        NOT NULL,
  status     TEXT        NOT NULL DEFAULT 'published'
                         CHECK (status IN ('draft', 'published')),
  value      JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, status)
);

ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.site_config TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_config TO authenticated;

DROP POLICY IF EXISTS "site_config: anon select published" ON public.site_config;
CREATE POLICY "site_config: anon select published"
  ON public.site_config FOR SELECT
  TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "site_config: admin select" ON public.site_config;
CREATE POLICY "site_config: admin select"
  ON public.site_config FOR SELECT
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin insert" ON public.site_config;
CREATE POLICY "site_config: admin insert"
  ON public.site_config FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin update" ON public.site_config;
CREATE POLICY "site_config: admin update"
  ON public.site_config FOR UPDATE
  TO authenticated
  USING  (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "site_config: admin delete" ON public.site_config;
CREATE POLICY "site_config: admin delete"
  ON public.site_config FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 2. FEEDBACK TRIAGE COLUMNS & RLS POLICIES
--    Adds moderation status + internal admin notes while keeping anon form insert working.
-- ─────────────────────────────────────────────

ALTER TABLE public.feedback
  ADD COLUMN IF NOT EXISTS status      TEXT        NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS admin_notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'feedback_status_check'
      AND conrelid = 'public.feedback'::regclass
  ) THEN
    ALTER TABLE public.feedback
      ADD CONSTRAINT feedback_status_check
      CHECK (status IN ('new', 'reviewed', 'resolved', 'archived'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS feedback_status_created_idx
  ON public.feedback (status, created_at DESC);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON public.feedback TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback TO authenticated;

DROP POLICY IF EXISTS "feedback: anon insert" ON public.feedback;
CREATE POLICY "feedback: anon insert"
  ON public.feedback FOR INSERT
  TO anon
  WITH CHECK (status = 'new' AND admin_notes IS NULL);

DROP POLICY IF EXISTS "feedback: admin select" ON public.feedback;
CREATE POLICY "feedback: admin select"
  ON public.feedback FOR SELECT
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "feedback: admin update" ON public.feedback;
CREATE POLICY "feedback: admin update"
  ON public.feedback FOR UPDATE
  TO authenticated
  USING  (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "feedback: admin delete" ON public.feedback;
CREATE POLICY "feedback: admin delete"
  ON public.feedback FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 3. PUBLIC SEAT-COUNT RPC FOR REGISTRATIONS
--    Lets the registration modal show seats left without exposing registrant emails/answers.
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_event_registration_count(p_event_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.events WHERE id = p_event_id AND is_published = true
    )
    THEN (SELECT COUNT(*)::INTEGER FROM public.event_registrations WHERE event_id = p_event_id)
    ELSE 0
  END;
$$;

REVOKE ALL ON FUNCTION public.get_event_registration_count(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_registration_count(UUID) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- 4. SITE MEDIA STORAGE BUCKET (for TV, Scene 1 & CMS assets)
-- ─────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-media',
  'site-media',
  true,
  10485760,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml', 'video/mp4', 'video/webm']
)
ON CONFLICT (id) DO UPDATE
  SET public             = EXCLUDED.public,
      file_size_limit    = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "site-media: public read"  ON storage.objects;
DROP POLICY IF EXISTS "site-media: admin insert" ON storage.objects;
DROP POLICY IF EXISTS "site-media: admin update" ON storage.objects;
DROP POLICY IF EXISTS "site-media: admin delete" ON storage.objects;

CREATE POLICY "site-media: public read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'site-media');

CREATE POLICY "site-media: admin insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'site-media'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "site-media: admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'site-media'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  )
  WITH CHECK (
    bucket_id = 'site-media'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "site-media: admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'site-media'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

-- ─────────────────────────────────────────────
-- 5. SEED STRUCTURED SITE CONFIGS (ON CONFLICT DO NOTHING)
--    Seeds both 'published' and 'draft' rows only if missing.
-- ─────────────────────────────────────────────

WITH seed_rows (key, value) AS (
  VALUES
  (
    'editorial.copy',
    '{
      "activeVariant": "picked",
      "introSubtitle": {
        "A": "Students building things here.",
        "B": "Built by students across campus.",
        "pick": "A"
      },
      "slides": [
        {
          "kickerLabel": { "A": "About", "B": "Who we are", "pick": "A" },
          "subhead": {
            "A": "Students who''d rather make things than just attend.",
            "B": "Code, film, design, and campus builds under one roof.",
            "pick": "A"
          },
          "fallbackTeaser": {
            "A": "Students making creative work together.",
            "B": "Design, code, film, and campus builds.",
            "pick": "B"
          }
        },
        {
          "kickerLabel": { "A": "Mission", "B": "Purpose", "pick": "A" },
          "subhead": {
            "A": "Make things worth showing up for.",
            "B": "Real projects, workshops, and nights that ship.",
            "pick": "A"
          },
          "fallbackTeaser": {
            "A": "Make things worth showing up for.",
            "B": "Student projects built past theory.",
            "pick": "B"
          }
        },
        {
          "kickerLabel": { "A": "Vision", "B": "Direction", "pick": "A" },
          "subhead": {
            "A": "Bigger student rooms, louder ideas, fewer limits.",
            "B": "A campus studio open to anyone ready to try.",
            "pick": "B"
          },
          "fallbackTeaser": {
            "A": "Open studio space across campus.",
            "B": "Where student builds go live.",
            "pick": "B"
          }
        },
        {
          "kickerLabel": { "A": "How it works", "B": "In practice", "pick": "B" },
          "subhead": {
            "A": "Workshops, sprints, and showcases students actually run.",
            "B": "Pick an idea, find four people, build it by Friday.",
            "pick": "B"
          },
          "fallbackTeaser": {
            "A": "Student-led builds and sprints.",
            "B": "How projects actually happen.",
            "pick": "B"
          }
        }
      ],
      "leadership": {
        "kickerLabel": { "A": "People", "B": "In their words", "pick": "A" },
        "heading": { "A": "Notes from the panel", "B": "From the organizers", "pick": "B" },
        "subtitle": {
          "A": "Faculty and student organizers.",
          "B": "Short notes from campus leads.",
          "pick": "B"
        },
        "counterMode": { "A": "role-fraction", "B": "plain-count", "pick": "B" }
      },
      "gallery": {
        "kickerPrefix": { "A": "Photo archive", "B": "Memories", "pick": "B" },
        "heading": { "A": "Ready to stalk us?", "B": "Take a look around.", "pick": "A" },
        "hintMode": { "A": "album-first", "B": "count-first", "pick": "B" },
        "ctaLabel": { "A": "Enter archive", "B": "Keep scrolling", "pick": "B" }
      }
    }'::jsonb
  ),
  (
    'site.flags',
    '{
      "editorialTypeEnabled": true,
      "tunnelFixEnabled": true,
      "editorialGalleryEnabled": true,
      "editorialPanelEnabled": true,
      "eventsNewspaperEnabled": true,
      "scene2Enabled": true,
      "galleryParallaxEnabled": true,
      "tunnelMobileV3": true,
      "nativeTouchScroll": true,
      "scene1HeadlineEnabled": true,
      "scene1FarScreenEnabled": true
    }'::jsonb
  ),
  (
    'nav.config',
    '{
      "items": [
        { "id": "home", "label": "Home", "visible": true },
        { "id": "about", "label": "About", "visible": true },
        { "id": "events", "label": "Events", "visible": true },
        { "id": "gallery", "label": "Gallery", "visible": true },
        { "id": "panel", "label": "Our Panel", "visible": true },
        { "id": "feedback", "label": "Feedback", "visible": true }
      ]
    }'::jsonb
  ),
  (
    'gallery.editorial',
    '{
      "tunnelDurationMs": 3500,
      "defaultAlbumTitle": "Gallery",
      "backButtonLabel": "← Tunnel",
      "replayButtonLabel": "Replay Wall",
      "tiltButtonLabel": "3D Angle",
      "closeButtonLabel": "× Close",
      "emptyAlbumText": "No photos in this album yet"
    }'::jsonb
  ),
  (
    'scene2.tv',
    '{
      "heading": "GenZone Broadcast",
      "autoplay": true,
      "fluidImageUrl": "/scene2/tv-fluid-bg.jpg",
      "studioBackdropUrl": "/scene2/tv-studio-bg.jpg",
      "offHint": "TV off · Press power dial to turn on",
      "pausedHint": "Paused · Press dial to resume or switch channel",
      "activeHint": "Power dial · Pause visual · Switch channel",
      "reenterButtonLabel": "Re-enter Tunnel",
      "channels": [
        {
          "code": "CH 01",
          "label": "RGB FLOW",
          "filter": "saturate(1.08) contrast(1.04)",
          "tint": "radial-gradient(circle at 50% 50%, rgba(255,34,154,0.12), rgba(0,217,255,0.12) 55%, transparent 82%)"
        },
        {
          "code": "CH 02",
          "label": "NEON PULSE",
          "filter": "hue-rotate(32deg) saturate(1.22) contrast(1.08)",
          "tint": "radial-gradient(circle at 38% 58%, rgba(255,208,0,0.18), rgba(255,42,148,0.18) 55%, transparent 85%)"
        },
        {
          "code": "CH 03",
          "label": "CYBER STATIC",
          "filter": "hue-rotate(-40deg) saturate(1.16) contrast(1.12)",
          "tint": "radial-gradient(circle at 60% 42%, rgba(0,224,255,0.22), rgba(168,85,247,0.18) 55%, transparent 85%)"
        },
        {
          "code": "CH 04",
          "label": "COLOR BARS",
          "filter": "saturate(0.92) contrast(1.18)",
          "tint": "repeating-linear-gradient(90deg, rgba(255,42,148,0.16) 0 16.66%, rgba(255,212,0,0.12) 16.66% 33.33%, rgba(0,224,255,0.16) 33.33% 50%, rgba(168,85,247,0.14) 50% 66.66%, rgba(255,255,255,0.06) 66.66% 83.33%, rgba(0,0,0,0.18) 83.33% 100%)"
        }
      ]
    }'::jsonb
  ),
  (
    'panel.editorial',
    '{
      "facultyKicker": "FACULTY COORDINATORS",
      "facultyCountSuffix": "ADVISORS",
      "facultyLocationTag": "VIT BHOPAL",
      "facultyCtaLabel": "ID CARD",
      "coreKicker": "EXECUTIVE BOARD",
      "coreHeading": "THE CORE PANEL.",
      "coreCountSuffix": "EXECUTIVES",
      "teamsKicker": "TEAM LEADS",
      "teamsHeading": "THE DOMAIN HEADS.",
      "teamsCountSuffix": "TEAMS",
      "leadBadgeLabel": "LEAD",
      "coLeadBadgeLabel": "CO-LEAD",
      "wingBadgeLabel": "3D ID WING"
    }'::jsonb
  ),
  (
    'feedback.form',
    '{
      "kinds": ["Idea", "Feedback", "Collab", "Other"],
      "namePlaceholder": "Your name *",
      "emailPlaceholder": "Email (optional)",
      "messagePlaceholder": "Your message *",
      "submitLabel": "Send it",
      "sendingLabel": "Sending…",
      "successTemplate": "Thanks {name}! Your {kind} landed in the zone.",
      "easterEggFooterHint": "Click anywhere or press Esc to close"
    }'::jsonb
  ),
  (
    'scene1.runtime',
    '{
      "corridorPosterUrl": "/scene1/corridor-poster.webp",
      "fallbackLogoUrl": "/genzone-fallback.svg",
      "ribbonOpacityDesktop": 0.32,
      "ribbonOpacityMobile": 0.22,
      "grainOpacity": 0.04,
      "fogDensity": 0.00024,
      "farScreenBrightness": 0.38,
      "easterEggDismissMs": 6000
    }'::jsonb
  )
)
INSERT INTO public.site_config (key, status, value, updated_at)
SELECT sr.key, st.status, sr.value, now()
FROM seed_rows sr
CROSS JOIN (VALUES ('published'), ('draft')) AS st(status)
ON CONFLICT (key, status) DO NOTHING;
