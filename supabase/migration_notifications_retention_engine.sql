-- ============================================================
-- MNUC MARKET — RETENTION & PSYCHOLOGICAL NOTIFICATION ENGINE
-- Inspired by Meta, TikTok, Duolingo, Hormozi & Codie Sanchez
-- ============================================================
-- Run in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/cyocqtxfmkdlrxtxdvyf/sql
--
-- Core Principles:
-- 1. NO GENERIC EMOJIS: Clean, professional typography & clean SVG icons in UI
-- 2. VARIABLE REWARD & CURIOSITY GAPS: Open information loops ("Someone in your department...", "A new exam paper for your course...")
-- 3. TARGETED DISCOVERY: Papers matched to student course/unit code; listings matched to student interests/followers
-- 4. ANTI-FATIGUE & SPAM GUARDS: Max caps per day, cooldowns, only relevant triggers
-- ============================================================

-- ── STEP 1: Extend notif_type enum with targeted discovery types ──
DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_listing';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_opportunity';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_event';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_deal';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_announcement';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_request';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'listing_saved';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'listing_viewed';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'listing_contact';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'payment_confirmed';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'payment_failed';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_review';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'new_follower';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'promotion_live';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'promotion_expiring';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'listing_expiring';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'milestone';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE public.notif_type ADD VALUE IF NOT EXISTS 'welcome';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── STEP 2: Smart Notification Helper with Anti-Spam Frequency Capping ──
CREATE OR REPLACE FUNCTION public.notify_user(
  p_user_id    uuid,
  p_type       public.notif_type,
  p_title      text,
  p_body       text    DEFAULT NULL,
  p_link       text    DEFAULT NULL,
  p_metadata   jsonb   DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_notif_id uuid;
  v_is_banned boolean;
  v_daily_count integer;
BEGIN
  -- Guard 1: Never notify banned users or non-existent profiles
  SELECT is_banned INTO v_is_banned
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND OR v_is_banned THEN
    RETURN NULL;
  END IF;

  -- Guard 2: Deduplication within 60 seconds (prevents trigger bounces)
  IF EXISTS (
    SELECT 1 FROM public.notifications
    WHERE user_id = p_user_id
      AND type = p_type
      AND title = p_title
      AND created_at > NOW() - INTERVAL '60 seconds'
  ) THEN
    RETURN NULL;
  END IF;

  -- Guard 3: Daily frequency capping (Meta / TikTok anti-fatigue rule)
  -- Max 8 non-critical broadcast/discovery notifications per day per user
  IF p_type IN ('new_listing', 'new_deal', 'new_event') THEN
    SELECT COUNT(*) INTO v_daily_count
    FROM public.notifications
    WHERE user_id = p_user_id
      AND type IN ('new_listing', 'new_deal', 'new_event')
      AND created_at > NOW() - INTERVAL '24 hours';
      
    IF v_daily_count >= 8 THEN
      RETURN NULL; -- Drop non-essential discovery noise so user doesn't mute notifications
    END IF;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link, metadata)
  VALUES (p_user_id, p_type, p_title, p_body, p_link, p_metadata)
  RETURNING id INTO v_notif_id;

  RETURN v_notif_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.notify_user(uuid, public.notif_type, text, text, text, jsonb)
  TO authenticated, service_role;

-- ── STEP 3: The Vault Curiosity Engine (Paper Uploaded/Approved) ──
-- Psychological Trigger: Academic Urgency + Social Proof
-- When an exam paper is approved, notify students enrolled in that specific course/department,
-- creating an immediate curiosity gap ("A verified past paper was just added for your unit").
CREATE OR REPLACE FUNCTION public.trg_paper_discovery_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_target_user record;
  v_clean_title text;
  v_clean_course text;
  v_clean_unit text;
BEGIN
  -- Trigger on newly approved paper or when paper transitions to is_approved = true
  IF (TG_OP = 'INSERT' AND NEW.is_approved = true) OR
     (TG_OP = 'UPDATE' AND OLD.is_approved = false AND NEW.is_approved = true) THEN

    -- Notify the uploader first (Investment -> Reward loop)
    IF NEW.uploader_id IS NOT NULL THEN
      PERFORM public.notify_user(
        NEW.uploader_id,
        'paper_approved',
        'Academic paper approved',
        '"' || LEFT(COALESCE(NEW.title, 'Your document'), 60) || '" is now available in the Vault.',
        '/vault.html',
        jsonb_build_object('paper_id', NEW.id)
      );
    END IF;

    v_clean_title := LEFT(COALESCE(NEW.title, 'Past Examination Paper'), 60);
    v_clean_course := COALESCE(NEW.course_name, '');
    v_clean_unit := COALESCE(NEW.course_code, '');

    -- Targeted Curiosity Loop:
    -- Find up to 40 students whose course matches this paper's course or unit code
    FOR v_target_user IN
      SELECT p.id, p.course
      FROM public.profiles p
      WHERE (NEW.uploader_id IS NULL OR p.id != NEW.uploader_id)
        AND p.is_banned = false
        AND (
          (v_clean_course != '' AND p.course ILIKE '%' || v_clean_course || '%') OR
          (v_clean_unit != '' AND p.course ILIKE '%' || v_clean_unit || '%') OR
          p.course IS NULL -- Freshers or users without course set yet get general academic drops
        )
      ORDER BY p.updated_at DESC
      LIMIT 40
      BEGIN
        PERFORM public.notify_user(
          v_target_user.id,
          'paper_approved',
          CASE 
            WHEN v_clean_unit != '' THEN 'New Vault drop: ' || v_clean_unit || ' past paper'
            ELSE 'New paper uploaded for ' || COALESCE(v_target_user.course, 'your course')
          END,
          v_clean_title || ' was just verified in the Vault. Download before your upcoming CAT or revision.',
          '/vault.html?q=' || replace(COALESCE(v_clean_unit, v_clean_title), ' ', '+'),
          jsonb_build_object('paper_id', NEW.id, 'course_code', v_clean_unit)
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END LOOP;


  ELSIF (TG_OP = 'UPDATE' AND OLD.is_approved = true AND NEW.is_approved = false) THEN
    -- If rejected / unapproved
    IF NEW.uploader_id IS NOT NULL THEN
      PERFORM public.notify_user(
        NEW.uploader_id,
        'paper_rejected',
        'Paper update: review needed',
        '"' || LEFT(COALESCE(NEW.title, 'Document'), 60) || '" was withdrawn or requires revision.',
        '/support.html',
        jsonb_build_object('paper_id', NEW.id)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_paper_discovery_notify ON public.exam_papers;
CREATE TRIGGER trg_paper_discovery_notify
  AFTER INSERT OR UPDATE OF is_approved ON public.exam_papers
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_paper_discovery_notify();

-- ── STEP 4: Targeted Listing Discovery Engine ──
-- Psychological Trigger: Category Alignment + Scarcity ("Grand Slam Value")
-- When a new listing is approved:
-- 1. Notify the seller that it's live
-- 2. Notify followers of that seller ("A seller you follow posted an item")
-- 3. Notify buyers whose profile interests match the listing category
CREATE OR REPLACE FUNCTION public.trg_listing_discovery_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_link text;
  v_follower record;
  v_interested_user record;
  v_seller_name text;
  v_short_title text;
  v_formatted_price text;
BEGIN
  -- Only trigger when listing transitions into 'active'
  IF (TG_OP = 'UPDATE' AND OLD.status = NEW.status) THEN
    RETURN NEW;
  END IF;

  v_link := '/listing.html?id=' || NEW.id::text;
  v_short_title := LEFT(NEW.title, 55);
  v_seller_name := COALESCE(NEW.seller_name, 'A campus seller');
  v_formatted_price := 'KES ' || COALESCE(ROUND(NEW.price)::text, '0');

  -- 1. Seller confirmation
  IF NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status IN ('pending', 'rejected')) THEN
    PERFORM public.notify_user(
      NEW.seller_id,
      'listing_approved',
      'Listing published',
      '"' || v_short_title || '" is live. Buyers near MNUC can now contact you on WhatsApp.',
      v_link,
      jsonb_build_object('listing_id', NEW.id, 'title', NEW.title)
    );

    -- 2. Follower discovery loop (Meta / Instagram model: "X posted a new item")
    IF to_regclass('public.follows') IS NOT NULL THEN
      FOR v_follower IN
        SELECT follower_id FROM public.follows WHERE following_id = NEW.seller_id LIMIT 30
      LOOP
        PERFORM public.notify_user(
          v_follower.follower_id,
          'new_listing',
          v_seller_name || ' posted a new item',
          '"' || v_short_title || '" (' || v_formatted_price || '). Tap to view condition and details.',
          v_link,
          jsonb_build_object('listing_id', NEW.id, 'seller_id', NEW.seller_id)
        );
      END LOOP;
    END IF;

    -- 3. Category interest matching (Curiosity Gap: "New item in Beddings / Electronics")
    FOR v_interested_user IN
      SELECT id FROM public.profiles
      WHERE id != NEW.seller_id
        AND is_banned = false
        AND (
          NEW.category = ANY(interests) OR
          -- For essentials like beddings and rentals, match freshers automatically
          (NEW.category IN ('beddings', 'rentals') AND year_of_study ILIKE '%Year 1%')
        )
      ORDER BY updated_at DESC
      LIMIT 25
    LOOP
      PERFORM public.notify_user(
        v_interested_user.id,
        'new_listing',
        'New arrival in ' || INITCAP(NEW.category),
        '"' || v_short_title || '" just listed for ' || v_formatted_price || '. Tap to see photos.',
        v_link,
        jsonb_build_object('listing_id', NEW.id, 'category', NEW.category)
      );
    END LOOP;

  ELSIF NEW.status = 'rejected' THEN
    PERFORM public.notify_user(
      NEW.seller_id,
      'listing_rejected',
      'Listing declined',
      '"' || v_short_title || '" requires edits or verification. Tap for support.',
      '/support.html',
      jsonb_build_object('listing_id', NEW.id)
    );

  ELSIF NEW.status = 'sold' AND (TG_OP = 'UPDATE' AND OLD.status != 'sold') THEN
    PERFORM public.notify_user(
      NEW.seller_id,
      'milestone',
      'Listing completed',
      'Great work! "' || v_short_title || '" marked as sold. Tap to list your next item.',
      '/post.html',
      jsonb_build_object('listing_id', NEW.id)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listing_status_notify ON public.listings;
DROP TRIGGER IF EXISTS trg_listing_discovery_notify ON public.listings;
CREATE TRIGGER trg_listing_discovery_notify
  AFTER INSERT OR UPDATE OF status ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_listing_discovery_notify();

-- ── STEP 5: Psychological Milestone & Variable Reward Triggers ──
-- Hook Model: Social validation without generic emojis
CREATE OR REPLACE FUNCTION public.trg_saved_listing_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_listing record;
  v_saver   record;
BEGIN
  SELECT id, seller_id, title INTO v_listing
  FROM public.listings WHERE id = NEW.listing_id;

  IF NOT FOUND OR v_listing.seller_id = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT full_name, username INTO v_saver
  FROM public.profiles WHERE id = NEW.user_id;

  -- Curiosity Trigger: Someone bookmarked your item; prompt seller to keep WhatsApp active
  PERFORM public.notify_user(
    v_listing.seller_id,
    'listing_saved',
    'Student saved your listing',
    COALESCE(v_saver.full_name, v_saver.username, 'A buyer') || ' bookmarked "' || LEFT(v_listing.title, 50) || '". Expect inquiries shortly.',
    '/listing.html?id=' || v_listing.id::text,
    jsonb_build_object('listing_id', v_listing.id, 'saver_id', NEW.user_id)
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_saved_listing_notify ON public.saved_listings;
CREATE TRIGGER trg_saved_listing_notify
  AFTER INSERT ON public.saved_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_saved_listing_notify();

SELECT '✅ Retention & Discovery Notification Engine compiled successfully' AS status;
