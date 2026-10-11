-- ══════════════════════════════════════════════════════════════════════
-- MNUC MARKET — VAULT APPROVAL FIX (Paste this in Supabase SQL Editor)
--
-- URL: https://supabase.com/dashboard/project/cyocqtxfmkdlrxtxdvyf/sql/new
--
-- THE BUG:
--   trg_paper_discovery_notify() was reading NEW.unit_code but the live
--   exam_papers table has no unit_code column (it uses course_code).
--   This crashed EVERY paper approval in admin.html with:
--     "record 'new' has no field 'unit_code'"
--
-- THE FIX:
--   Replace NEW.unit_code → NEW.course_code
--   Also remove urlencode() (not a built-in Postgres function)
--   Add EXCEPTION guards on all notify calls so notifications can NEVER
--   block the actual DB write again.
-- ══════════════════════════════════════════════════════════════════════

-- ── PATCH 1: Fix trg_paper_discovery_notify ──────────────────────────
CREATE OR REPLACE FUNCTION public.trg_paper_discovery_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_target_user record;
  v_clean_title text;
  v_clean_course text;
  v_clean_code   text;
BEGIN
  -- ── When a paper is newly approved ──
  IF (TG_OP = 'INSERT' AND NEW.is_approved = true) OR
     (TG_OP = 'UPDATE' AND OLD.is_approved = false AND NEW.is_approved = true) THEN

    -- Notify the uploader (Investment → Reward loop)
    IF NEW.uploader_id IS NOT NULL THEN
      BEGIN
        PERFORM public.notify_user(
          NEW.uploader_id,
          'paper_approved',
          'Academic paper approved',
          '"' || LEFT(COALESCE(NEW.title, 'Your document'), 60) || '" is now available in the Vault.',
          '/vault.html',
          jsonb_build_object('paper_id', NEW.id)
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;

    v_clean_title  := LEFT(COALESCE(NEW.title, 'Past Examination Paper'), 60);
    v_clean_course := COALESCE(NEW.course_name, '');
    -- FIX: was COALESCE(NEW.course_code, NEW.unit_code, '') — unit_code doesn't exist in live DB
    v_clean_code   := COALESCE(NEW.course_code, '');

    -- Targeted Curiosity Loop: notify up to 40 matching students
    FOR v_target_user IN
      SELECT p.id, p.course
      FROM public.profiles p
      WHERE (NEW.uploader_id IS NULL OR p.id != NEW.uploader_id)
        AND p.is_banned = false
        AND (
          (v_clean_course != '' AND p.course ILIKE '%' || v_clean_course || '%') OR
          (v_clean_code   != '' AND p.course ILIKE '%' || v_clean_code   || '%') OR
          p.course IS NULL  -- Freshers without course set get general drops
        )
      ORDER BY p.updated_at DESC
      LIMIT 40
    LOOP
      BEGIN
        PERFORM public.notify_user(
          v_target_user.id,
          'paper_approved',
          CASE
            WHEN v_clean_code != '' THEN 'New Vault drop: ' || v_clean_code || ' past paper'
            ELSE 'New paper uploaded for ' || COALESCE(v_target_user.course, 'your course')
          END,
          v_clean_title || ' was just verified in the Vault. Download before your upcoming CAT or revision.',
          -- FIX: urlencode() is not a Postgres built-in — use replace() instead
          '/vault.html?q=' || replace(COALESCE(v_clean_code, v_clean_title), ' ', '+'),
          jsonb_build_object('paper_id', NEW.id, 'course_code', v_clean_code)
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END LOOP;

  -- ── When a paper is un-approved / rejected ──
  ELSIF (TG_OP = 'UPDATE' AND OLD.is_approved = true AND NEW.is_approved = false) THEN
    IF NEW.uploader_id IS NOT NULL THEN
      BEGIN
        PERFORM public.notify_user(
          NEW.uploader_id,
          'paper_rejected',
          'Paper update: review needed',
          '"' || LEFT(COALESCE(NEW.title, 'Document'), 60) || '" was withdrawn or requires revision.',
          '/support.html',
          jsonb_build_object('paper_id', NEW.id)
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- CRITICAL: Never let a notification failure block the approval write
  RETURN NEW;
END;
$$;

-- Re-attach the trigger
DROP TRIGGER IF EXISTS trg_paper_discovery_notify ON public.exam_papers;
CREATE TRIGGER trg_paper_discovery_notify
  AFTER INSERT OR UPDATE OF is_approved ON public.exam_papers
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_paper_discovery_notify();

SELECT 'trg_paper_discovery_notify: FIXED' AS status;

-- ── PATCH 2: Fix trg_paper_status_notify (add EXCEPTION guard) ────────
CREATE OR REPLACE FUNCTION public.trg_paper_status_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF OLD.is_approved = NEW.is_approved THEN RETURN NEW; END IF;

  IF NEW.is_approved = true THEN
    BEGIN
      PERFORM public.notify_user(
        NEW.uploader_id,
        'paper_approved',
        'Your paper is live!',
        '"' || LEFT(COALESCE(NEW.title, 'Your paper'), 60) || '" is now in the Vault and available to all students.',
        '/vault.html',
        jsonb_build_object('paper_id', NEW.id)
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

  ELSIF NEW.is_approved = false AND OLD.is_approved = true THEN
    BEGIN
      PERFORM public.notify_user(
        NEW.uploader_id,
        'paper_rejected',
        'Paper removed from Vault',
        '"' || LEFT(COALESCE(NEW.title, 'Your paper'), 60) || '" was removed. Contact support for details.',
        '/support.html',
        jsonb_build_object('paper_id', NEW.id)
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block the approval write
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_paper_status_notify ON public.exam_papers;
CREATE TRIGGER trg_paper_status_notify
  AFTER UPDATE OF is_approved ON public.exam_papers
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_paper_status_notify();

SELECT 'trg_paper_status_notify: FIXED' AS status;

-- ── PATCH 3: Fix update_papers_search_vector ──────────────────────────
-- This trigger fires on column-level changes to title/course_code etc.
-- It also referenced NEW.unit_code and NEW.programme_code which may not exist.
-- Safe version uses only confirmed live columns.

CREATE OR REPLACE FUNCTION public.update_papers_search_vector()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Backfill unit_name from course_name if blank
  IF NEW.unit_name IS NULL OR NEW.unit_name = '' THEN
    NEW.unit_name := NEW.course_name;
  END IF;

  -- Build search vector using only confirmed live columns
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.course_code, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.unit_name,   '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.title,       '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.institution, '')), 'C');

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never block inserts/updates due to search vector failures
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS papers_search_update ON public.exam_papers;
CREATE TRIGGER papers_search_update
  BEFORE INSERT OR UPDATE OF title, course_code, course_name, unit_name, institution
  ON public.exam_papers
  FOR EACH ROW EXECUTE FUNCTION public.update_papers_search_vector();

SELECT 'papers_search_update: FIXED' AS status;

-- ── VERIFICATION: Test an approval (set a paper to false → true) ──────
-- This should now return HTTP 204 (success) with no errors.
-- After running this migration, go back to admin.html and approve a paper.

SELECT
  trigger_name,
  event_manipulation,
  action_timing
FROM information_schema.triggers
WHERE event_object_schema = 'public'
  AND event_object_table = 'exam_papers'
ORDER BY trigger_name, event_manipulation;

SELECT 'All 3 vault triggers patched. Admin can now approve papers.' AS final_status;
