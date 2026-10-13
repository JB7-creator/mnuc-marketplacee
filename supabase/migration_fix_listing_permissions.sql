-- ============================================================
-- MNUC MARKETPLACE — PERMISSION & LISTING FIX MIGRATION
-- Run this in Supabase Dashboard → SQL Editor → New Query:
-- https://supabase.com/dashboard/project/cyocqtxfmkdlrxtxdvyf/sql
-- ============================================================

-- ── 1. Fix Schema & Table Grants on auth.users ───────────────
-- When public tables have foreign keys pointing to auth.users,
-- PostgreSQL requires the executing role to have REFERENCES/SELECT
-- privileges on auth.users to validate the foreign key constraint.
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

DO $$
BEGIN
  -- Grant column-level SELECT on auth.users so foreign key checks succeed
  BEGIN
    GRANT SELECT (id, email) ON auth.users TO authenticated, anon;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- Grant REFERENCES on auth.users
  BEGIN
    GRANT REFERENCES ON auth.users TO authenticated;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END $$;

-- If a table or view named public.users exists in the DB, grant access
DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    GRANT ALL ON public.users TO authenticated, service_role;
    GRANT SELECT ON public.users TO anon;
  END IF;
END $$;


-- ── 2. Clean Modern RLS Policies on public.listings ──────────
-- Ensures listings can be inserted, queried, updated without
-- touching restricted tables or deprecated auth.role() checks.
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.listings TO authenticated, service_role;
GRANT SELECT ON public.listings TO anon;

DROP POLICY IF EXISTS "Authenticated users can create listings" ON public.listings;
CREATE POLICY "Authenticated users can create listings"
  ON public.listings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Active listings are publicly readable" ON public.listings;
CREATE POLICY "Active listings are publicly readable"
  ON public.listings FOR SELECT
  USING (
    status = 'active'
    OR auth.uid() = seller_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Sellers can update their own listings" ON public.listings;
CREATE POLICY "Sellers can update their own listings"
  ON public.listings FOR UPDATE
  TO authenticated
  USING (auth.uid() = seller_id)
  WITH CHECK (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Admins can update any listing" ON public.listings;
CREATE POLICY "Admins can update any listing"
  ON public.listings FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Sellers can delete their own listings" ON public.listings;
CREATE POLICY "Sellers can delete their own listings"
  ON public.listings FOR DELETE
  TO authenticated
  USING (auth.uid() = seller_id);


-- ── 3. Fault-Tolerant Listing Notification Trigger ───────────
-- Guarantees that notification dispatch NEVER blocks listing creation
CREATE OR REPLACE FUNCTION public.trg_listing_discovery_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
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
  IF NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status IN ('pending', 'rejected', 'pending_payment')) THEN
    BEGIN
      PERFORM public.notify_user(
        NEW.seller_id,
        'listing_approved',
        'Listing published',
        '"' || v_short_title || '" is live. Buyers near MNUC can now contact you on WhatsApp.',
        v_link,
        jsonb_build_object('listing_id', NEW.id, 'title', NEW.title)
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

    -- 2. Follower discovery loop
    IF to_regclass('public.follows') IS NOT NULL THEN
      FOR v_follower IN
        SELECT follower_id FROM public.follows WHERE following_id = NEW.seller_id LIMIT 30
      LOOP
        BEGIN
          PERFORM public.notify_user(
            v_follower.follower_id,
            'new_listing',
            v_seller_name || ' posted a new item',
            '"' || v_short_title || '" (' || v_formatted_price || '). Tap to view condition and details.',
            v_link,
            jsonb_build_object('listing_id', NEW.id, 'seller_id', NEW.seller_id)
          );
        EXCEPTION WHEN OTHERS THEN NULL;
        END;
      END LOOP;
    END IF;

    -- 3. Category interest matching
    FOR v_interested_user IN
      SELECT id FROM public.profiles
      WHERE id != NEW.seller_id
        AND is_banned = false
        AND (
          NEW.category = ANY(interests) OR
          (NEW.category IN ('beddings', 'rentals') AND year_of_study ILIKE '%Year 1%')
        )
      ORDER BY updated_at DESC
      LIMIT 25
    LOOP
      BEGIN
        PERFORM public.notify_user(
          v_interested_user.id,
          'new_listing',
          'New arrival in ' || INITCAP(NEW.category),
          '"' || v_short_title || '" just listed for ' || v_formatted_price || '. Tap to see photos.',
          v_link,
          jsonb_build_object('listing_id', NEW.id, 'category', NEW.category)
        );
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END LOOP;

  ELSIF NEW.status = 'rejected' THEN
    BEGIN
      PERFORM public.notify_user(
        NEW.seller_id,
        'listing_rejected',
        'Listing declined',
        '"' || v_short_title || '" requires edits or verification. Tap for support.',
        '/support.html',
        jsonb_build_object('listing_id', NEW.id)
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

  ELSIF NEW.status = 'sold' AND (TG_OP = 'UPDATE' AND OLD.status != 'sold') THEN
    BEGIN
      PERFORM public.notify_user(
        NEW.seller_id,
        'milestone',
        'Listing completed',
        'Great work! "' || v_short_title || '" marked as sold. Tap to list your next item.',
        '/post.html',
        jsonb_build_object('listing_id', NEW.id)
      );
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Catch-all guard: notifications never break the listing write
  RETURN NEW;
END;
$$;


-- ── 4. Ensure Support Tickets Table with Full Admin Delete ───
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code text DEFAULT ('TK-' || UPPER(SUBSTR(MD5(RANDOM()::text), 1, 6))),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email text,
  subject text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  description text NOT NULL,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.support_tickets TO authenticated, service_role;
GRANT SELECT ON public.support_tickets TO anon;

DROP POLICY IF EXISTS "Users can view own support tickets" ON public.support_tickets;
CREATE POLICY "Users can view own support tickets"
  ON public.support_tickets FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Users can insert support tickets" ON public.support_tickets;
CREATE POLICY "Users can insert support tickets"
  ON public.support_tickets FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "Admins can update support tickets" ON public.support_tickets;
CREATE POLICY "Admins can update support tickets"
  ON public.support_tickets FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Admins can delete support tickets" ON public.support_tickets;
CREATE POLICY "Admins can delete support tickets"
  ON public.support_tickets FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );


-- ── 5. Enable Permanent Deletion on Feedback & Reports ───────
ALTER TABLE public.beta_feedback ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.beta_feedback TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins can delete feedback" ON public.beta_feedback;
CREATE POLICY "Admins can delete feedback"
  ON public.beta_feedback FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.reports TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
  ON public.reports FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

SELECT '✅ LISTING & SUPPORT PERMISSIONS MIGRATION APPLIED' AS status;
