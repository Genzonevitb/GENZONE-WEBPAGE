-- =============================================================================
-- GenZone — About 3D Cube Faces Table & Seed Data
-- File: 15_about_cube.sql
-- Safe to re-run: IF NOT EXISTS, DROP POLICY IF EXISTS, idempotent seed guard.
-- =============================================================================

-- ─────────────────────────────────────────────
-- TABLE
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.about_cube_faces (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  label       TEXT        NOT NULL,
  title       TEXT        NOT NULL,
  body        TEXT        NOT NULL,
  stat_value  TEXT,
  stat_label  TEXT,
  accent      TEXT        NOT NULL DEFAULT 'cyan'
                          CHECK (accent IN ('pink', 'cyan', 'yellow')),
  is_visible  BOOLEAN     NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS about_cube_faces_sort_idx
  ON public.about_cube_faces (sort_order ASC, created_at ASC);

-- ─────────────────────────────────────────────
-- ROW LEVEL SECURITY & GRANTS
-- ─────────────────────────────────────────────

ALTER TABLE public.about_cube_faces ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.about_cube_faces TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_cube_faces TO authenticated;

-- Public read: anon sees only is_visible = true
DROP POLICY IF EXISTS "about_cube_faces: anon select visible" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: anon select visible"
  ON public.about_cube_faces FOR SELECT
  TO anon
  USING (is_visible = true);

-- Authenticated read: public visible rows + admins can read all (including hidden)
DROP POLICY IF EXISTS "about_cube_faces: authenticated select" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: authenticated select"
  ON public.about_cube_faces FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

-- Admin writes only
DROP POLICY IF EXISTS "about_cube_faces: admin insert" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: admin insert"
  ON public.about_cube_faces FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_cube_faces: admin update" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: admin update"
  ON public.about_cube_faces FOR UPDATE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins))
  WITH CHECK (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

DROP POLICY IF EXISTS "about_cube_faces: admin delete" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: admin delete"
  ON public.about_cube_faces FOR DELETE
  TO authenticated
  USING (auth.jwt() ->> 'email' IN (SELECT email FROM public.admins));

-- ─────────────────────────────────────────────
-- IDEMPOTENT SEED (4 faces reusing existing site content & stats)
-- ─────────────────────────────────────────────

DO $$
DECLARE
  v_heading     TEXT := 'A playground for people who make things.';
  v_paragraph   TEXT := 'GenZone is the college''s creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who''d rather build than sit still.';
  v_story       TEXT := '[Placeholder: your club''s story, mission and founding year go here.]';
  v_stats_body  TEXT := '00+ Members · 00+ Events · 00 Domains';
  v_stat_value  TEXT := '00+';
  v_stat_label  TEXT := 'Members';
  v_conf        JSONB;
  v_tmp         TEXT;
BEGIN
  -- Do not overwrite or duplicate if rows already exist
  IF EXISTS (SELECT 1 FROM public.about_cube_faces) THEN
    RETURN;
  END IF;

  -- Reuse published site_config.about_config if present
  BEGIN
    SELECT value INTO v_conf
    FROM public.site_config
    WHERE key = 'about_config' AND status = 'published'
    LIMIT 1;

    IF v_conf IS NOT NULL THEN
      IF COALESCE(trim(v_conf ->> 'heading'), '') <> '' THEN
        v_heading := trim(v_conf ->> 'heading');
      END IF;
      IF COALESCE(trim(v_conf ->> 'paragraph'), '') <> '' THEN
        v_paragraph := trim(v_conf ->> 'paragraph');
      END IF;
      IF COALESCE(trim(v_conf ->> 'story'), '') <> '' THEN
        v_story := trim(v_conf ->> 'story');
      END IF;
    END IF;
  EXCEPTION WHEN undefined_table THEN
    NULL;
  END;

  -- Fallback to flat settings keys if site_config didn't set them
  BEGIN
    SELECT value INTO v_tmp FROM public.settings WHERE key = 'about_heading' LIMIT 1;
    IF v_conf IS NULL AND COALESCE(trim(v_tmp), '') <> '' THEN
      v_heading := trim(v_tmp);
    END IF;

    SELECT value INTO v_tmp FROM public.settings WHERE key = 'about_paragraph' LIMIT 1;
    IF v_conf IS NULL AND COALESCE(trim(v_tmp), '') <> '' THEN
      v_paragraph := trim(v_tmp);
    END IF;

    SELECT value INTO v_tmp FROM public.settings WHERE key = 'about_story' LIMIT 1;
    IF v_conf IS NULL AND COALESCE(trim(v_tmp), '') <> '' THEN
      v_story := trim(v_tmp);
    END IF;
  EXCEPTION WHEN undefined_table THEN
    NULL;
  END;

  -- Reuse existing about_stats rows for Face 4
  BEGIN
    SELECT string_agg(value || ' ' || label, ' · ' ORDER BY sort_order ASC)
    INTO v_tmp
    FROM public.about_stats;

    IF COALESCE(trim(v_tmp), '') <> '' THEN
      v_stats_body := trim(v_tmp);
    END IF;

    SELECT value, label
    INTO v_tmp, v_stat_label
    FROM public.about_stats
    ORDER BY sort_order ASC
    LIMIT 1;

    IF COALESCE(trim(v_tmp), '') <> '' THEN
      v_stat_value := trim(v_tmp);
    ELSE
      v_stat_value := '00+';
    END IF;

    IF COALESCE(trim(v_stat_label), '') = '' THEN
      v_stat_label := 'Members';
    END IF;
  EXCEPTION WHEN undefined_table THEN
    NULL;
  END;

  INSERT INTO public.about_cube_faces (
    sort_order,
    label,
    title,
    body,
    stat_value,
    stat_label,
    accent,
    is_visible
  ) VALUES
    (
      0,
      '01 / WHO WE ARE',
      v_heading,
      v_paragraph,
      NULL,
      NULL,
      'pink',
      true
    ),
    (
      1,
      '02 / WHAT WE DO',
      'Create. Code. Ship. Perform.',
      'Designers, coders, filmmakers, artists and curious minds running hands-on workshops, hackathons, showcases and college fests.',
      NULL,
      NULL,
      'cyan',
      true
    ),
    (
      2,
      '03 / OUR STORY',
      'Built to never sit still.',
      v_story,
      NULL,
      NULL,
      'yellow',
      true
    ),
    (
      3,
      '04 / BY THE NUMBERS',
      'Members, Events & Domains',
      v_stats_body,
      v_stat_value,
      v_stat_label,
      'cyan',
      true
    );
END $$;
