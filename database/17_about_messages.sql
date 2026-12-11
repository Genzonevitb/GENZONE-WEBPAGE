-- =============================================================================
-- GenZone — About "Voices" Messages Table, Storage Bucket, Settings & Seeds
-- File: 17_about_messages.sql
-- Safe to re-run: IF NOT EXISTS, ON CONFLICT DO NOTHING, DROP POLICY IF EXISTS.
-- =============================================================================

-- ─────────────────────────────────────────────
-- 1. TABLE & INDEX
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.about_messages (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  heading     TEXT        NOT NULL,
  message     TEXT        NOT NULL,
  person_name TEXT        NOT NULL,
  person_role TEXT,
  photo_url   TEXT,
  photo_path  TEXT,
  accent      TEXT        NOT NULL DEFAULT 'pink'
                          CHECK (accent IN ('pink', 'cyan', 'yellow')),
  is_visible  BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.about_messages
  ADD COLUMN IF NOT EXISTS photo_path TEXT;

CREATE INDEX IF NOT EXISTS about_messages_sort_idx
  ON public.about_messages (sort_order ASC, created_at ASC);

-- ─────────────────────────────────────────────
-- 2. ROW LEVEL SECURITY & GRANTS
-- ─────────────────────────────────────────────

ALTER TABLE public.about_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.about_messages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_messages TO authenticated;

-- Public read: anon sees only visible messages
DROP POLICY IF EXISTS "about_messages: anon select visible" ON public.about_messages;
CREATE POLICY "about_messages: anon select visible"
  ON public.about_messages FOR SELECT
  TO anon
  USING (is_visible = true);

-- Authenticated read: visible messages for everyone + all messages for admins
DROP POLICY IF EXISTS "about_messages: authenticated select" ON public.about_messages;
CREATE POLICY "about_messages: authenticated select"
  ON public.about_messages FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

-- Admin writes only
DROP POLICY IF EXISTS "about_messages: admin insert" ON public.about_messages;
CREATE POLICY "about_messages: admin insert"
  ON public.about_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_messages: admin update" ON public.about_messages;
CREATE POLICY "about_messages: admin update"
  ON public.about_messages FOR UPDATE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_messages: admin delete" ON public.about_messages;
CREATE POLICY "about_messages: admin delete"
  ON public.about_messages FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- 3. PUBLIC STORAGE BUCKET: 'messages'
-- ─────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'messages',
  'messages',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
  SET public             = EXCLUDED.public,
      file_size_limit    = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "messages: public read"   ON storage.objects;
DROP POLICY IF EXISTS "messages: admin insert"  ON storage.objects;
DROP POLICY IF EXISTS "messages: admin update"  ON storage.objects;
DROP POLICY IF EXISTS "messages: admin delete"  ON storage.objects;

CREATE POLICY "messages: public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'messages');

CREATE POLICY "messages: admin insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "messages: admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

CREATE POLICY "messages: admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'messages'
    AND auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

-- ─────────────────────────────────────────────
-- 4. SETTINGS KEYS FOR SECTION LABEL & HEADING
-- ─────────────────────────────────────────────

INSERT INTO public.settings (key, value) VALUES
  ('about_voices_label',   'Voices'),
  ('about_voices_heading', 'Words from the people behind it.')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- 5. IDEMPOTENT SEED ROWS (only if table empty)
-- ─────────────────────────────────────────────

INSERT INTO public.about_messages (
  sort_order,
  heading,
  message,
  person_name,
  person_role,
  photo_url,
  accent,
  is_visible
)
SELECT v.sort_order, v.heading, v.message, v.person_name, v.person_role, v.photo_url, v.accent, v.is_visible
FROM (
  VALUES
    (
      0,
      'From the Faculty',
      'GenZone turns curiosity into craft — giving students a space where bold experiments, late-night builds, and creative teamwork thrive beyond the classroom.',
      'Faculty Advisor',
      'Faculty Coordinator',
      NULL::text,
      'cyan',
      true
    ),
    (
      1,
      'From the President',
      'We started with one simple promise: build things worth showing up for. Whether you code, design, film, or organize, there is a stage waiting for you here.',
      'Club President',
      'President, GenZone',
      NULL::text,
      'pink',
      true
    ),
    (
      2,
      'From the Vice President',
      'Every workshop, hackathon, and showcase happens because students step up with wild ideas and back each other to ship them on campus.',
      'Vice President',
      'Vice President, GenZone',
      NULL::text,
      'yellow',
      true
    )
) AS v(sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM public.about_messages);
