-- =============================================================================
-- GenZone — About 3D Cube Schema, RLS, and Simplified 4-Face Seed (Re-runnable)
-- File: 16_about_cube_simplify.sql
-- Safe to run standalone on a fresh DB OR on top of 15_about_cube.sql.
-- =============================================================================

-- ─────────────────────────────────────────────
-- 1. TABLE, INDEX, GRANTS & RLS
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.about_cube_faces (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  label       TEXT        NOT NULL DEFAULT '',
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

ALTER TABLE public.about_cube_faces ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.about_cube_faces TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_cube_faces TO authenticated;

DROP POLICY IF EXISTS "about_cube_faces: anon select visible" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: anon select visible"
  ON public.about_cube_faces FOR SELECT
  TO anon
  USING (is_visible = true);

DROP POLICY IF EXISTS "about_cube_faces: authenticated select" ON public.about_cube_faces;
CREATE POLICY "about_cube_faces: authenticated select"
  ON public.about_cube_faces FOR SELECT
  TO authenticated
  USING (
    is_visible = true
    OR auth.jwt() ->> 'email' IN (SELECT email FROM public.admins)
  );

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
-- 2. MAIN HEADING SETTING
-- ─────────────────────────────────────────────

INSERT INTO public.settings (key, value)
VALUES ('about_heading', 'A playground for people who make things.')
ON CONFLICT (key) DO NOTHING;

-- ─────────────────────────────────────────────
-- 3. CONVERT ANY STATS FACE & SEED DEFAULTS
-- ─────────────────────────────────────────────

-- Update only the former stats ("By the numbers") face without touching faces 1–3
UPDATE public.about_cube_faces
SET
  title      = 'Join the zone',
  body       = 'Ready to make something loud? Come build, design, film, code and ship projects with GenZone this semester.',
  stat_value = NULL,
  stat_label = NULL,
  is_visible = true
WHERE (
  stat_value IS NOT NULL
  OR stat_label IS NOT NULL
  OR label ILIKE '%NUMBERS%'
  OR title ILIKE '%Members%'
  OR body ILIKE '%Members%'
  OR sort_order = 4
)
AND title <> 'Join the zone';

-- Clear any leftover stat fields without altering titles or bodies
UPDATE public.about_cube_faces
SET
  stat_value = NULL,
  stat_label = NULL
WHERE stat_value IS NOT NULL
   OR stat_label IS NOT NULL;

-- Seed missing plain About rows up to 4 (reusing existing about_paragraph / about_story if present)
DO $$
DECLARE
  v_paragraph  TEXT := 'GenZone is the college''s creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who''d rather build than sit still.';
  v_story      TEXT := '[Placeholder: your club''s story, mission and founding year go here.]';
  v_tmp        TEXT;
  v_count      INTEGER;
  v_next_order INTEGER;
BEGIN
  BEGIN
    SELECT value INTO v_tmp FROM public.settings WHERE key = 'about_paragraph' LIMIT 1;
    IF COALESCE(trim(v_tmp), '') <> '' THEN v_paragraph := trim(v_tmp); END IF;
    SELECT value INTO v_tmp FROM public.settings WHERE key = 'about_story' LIMIT 1;
    IF COALESCE(trim(v_tmp), '') <> '' THEN v_story := trim(v_tmp); END IF;
  EXCEPTION WHEN undefined_table THEN
    NULL;
  END;

  SELECT count(*), COALESCE(max(sort_order), -1) + 1
  INTO v_count, v_next_order
  FROM public.about_cube_faces;

  IF v_count = 0 THEN
    INSERT INTO public.about_cube_faces (sort_order, label, title, body, accent, is_visible)
    VALUES
      (0, '01', 'Who we are',    v_paragraph, 'pink',   true),
      (1, '02', 'What we do',    'Hands-on workshops, 24-hour hackathons, showcases and campus experiences where ideas turn into real projects.', 'cyan', true),
      (2, '03', 'Our story',     v_story,     'yellow', true),
      (3, '04', 'Join the zone', 'Ready to make something loud? Come build, design, film, code and ship projects with GenZone this semester.', 'pink', true);
  ELSE
    WHILE v_count < 4 LOOP
      INSERT INTO public.about_cube_faces (sort_order, label, title, body, accent, is_visible)
      VALUES (
        v_next_order,
        lpad((v_count + 1)::text, 2, '0'),
        CASE v_count
          WHEN 1 THEN 'What we do'
          WHEN 2 THEN 'Our story'
          ELSE 'Join the zone'
        END,
        CASE v_count
          WHEN 1 THEN 'Hands-on workshops, 24-hour hackathons, showcases and campus experiences where ideas turn into real projects.'
          WHEN 2 THEN v_story
          ELSE 'Ready to make something loud? Come build, design, film, code and ship projects with GenZone this semester.'
        END,
        CASE (v_count % 3)
          WHEN 0 THEN 'pink'
          WHEN 1 THEN 'cyan'
          ELSE 'yellow'
        END,
        true
      );
      v_count := v_count + 1;
      v_next_order := v_next_order + 1;
    END LOOP;
  END IF;
END $$;

-- Guarantee exactly 4 rows have is_visible = true
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (ORDER BY sort_order ASC, created_at ASC) AS rn
  FROM public.about_cube_faces
)
UPDATE public.about_cube_faces AS f
SET is_visible = (r.rn <= 4)
FROM ranked AS r
WHERE f.id = r.id;
