-- ============================================================
-- MNUC MARKET — RATINGS, PRODUCT REVIEWS & REQUESTS MIGRATION
-- Fixes:
-- 1. trg_seller_rating_notify crash (record "new" has no field "reviewer_id")
-- 2. Creates missing public.product_reviews table for shop.html
-- 3. Ensures student_requests columns and RLS are fully aligned
-- ============================================================

-- ── 1. Fix Seller Ratings Notification Trigger ───────────────
-- Dedicated trigger function for seller_ratings table (uses buyer_id, seller_id)
CREATE OR REPLACE FUNCTION public.trg_seller_rating_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_listing   record;
  v_buyer     record;
  v_stars     text;
  v_buyer_id  uuid;
  v_seller_id uuid;
  v_review    text;
BEGIN
  -- Extract columns safely
  v_buyer_id  := NEW.buyer_id;
  v_seller_id := NEW.seller_id;
  v_review    := NEW.review;

  IF v_buyer_id IS NULL OR v_seller_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Don't notify if self-rated
  IF v_seller_id = v_buyer_id THEN
    RETURN NEW;
  END IF;

  SELECT title INTO v_listing
  FROM public.listings
  WHERE id = NEW.listing_id;

  SELECT full_name, username INTO v_buyer
  FROM public.profiles WHERE id = v_buyer_id;

  v_stars := REPEAT('⭐', GREATEST(1, LEAST(5, COALESCE(NEW.rating, 5)::int)));

  -- Send notification if notify_user function exists
  IF to_regprocedure('public.notify_user(uuid,text,text,text,text,jsonb)') IS NOT NULL THEN
    PERFORM public.notify_user(
      v_seller_id,
      'new_review',
      v_stars || ' New rating on your seller profile',
      COALESCE(v_buyer.full_name, v_buyer.username, 'A student') || ' rated you ' || NEW.rating || '/5: ' || COALESCE(LEFT(v_review, 80), 'No comment left.'),
      '/dashboard.html?tab=reviews',
      jsonb_build_object('listing_id', NEW.listing_id, 'rating', NEW.rating)
    );
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Never crash the rating insertion if notification fails
  RETURN NEW;
END;
$$;

-- Bind trigger to seller_ratings
DO $$
BEGIN
  IF to_regclass('public.seller_ratings') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_seller_rating_notify ON public.seller_ratings;
    CREATE TRIGGER trg_seller_rating_notify
      AFTER INSERT OR UPDATE ON public.seller_ratings
      FOR EACH ROW
      EXECUTE FUNCTION public.trg_seller_rating_notify();
  END IF;
END;
$$;

-- Also protect trg_review_notify from crashing if called on reviews
CREATE OR REPLACE FUNCTION public.trg_review_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_listing   record;
  v_reviewer  record;
  v_stars     text;
  v_rev_id    uuid;
  v_seller_id uuid;
BEGIN
  -- Support both reviews (reviewer_id, reviewed_id) and seller_ratings (buyer_id, seller_id)
  BEGIN
    v_rev_id := NEW.reviewer_id;
  EXCEPTION WHEN OTHERS THEN
    v_rev_id := NEW.buyer_id;
  END;

  BEGIN
    v_seller_id := NEW.reviewed_id;
  EXCEPTION WHEN OTHERS THEN
    v_seller_id := NEW.seller_id;
  END;

  IF v_rev_id IS NULL OR v_seller_id IS NULL OR v_rev_id = v_seller_id THEN
    RETURN NEW;
  END IF;

  SELECT id, seller_id, title INTO v_listing
  FROM public.listings
  WHERE id = NEW.listing_id;

  SELECT full_name, username INTO v_reviewer
  FROM public.profiles WHERE id = v_rev_id;

  v_stars := REPEAT('⭐', GREATEST(1, LEAST(5, COALESCE(NEW.rating, 5)::int)));

  IF to_regprocedure('public.notify_user(uuid,text,text,text,text,jsonb)') IS NOT NULL THEN
    PERFORM public.notify_user(
      v_seller_id,
      'new_review',
      v_stars || ' New review received',
      COALESCE(v_reviewer.full_name, v_reviewer.username, 'A student') || ' left a ' || NEW.rating || '/5 rating.',
      '/dashboard.html?tab=reviews',
      jsonb_build_object('listing_id', NEW.listing_id, 'rating', NEW.rating)
    );
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;


-- ── 2. Create Product Reviews Table (for shop.html) ──────────
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL,
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_name text NOT NULL DEFAULT 'MNUC Student',
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON public.product_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_created ON public.product_reviews(created_at DESC);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Product reviews are publicly readable" ON public.product_reviews;
  CREATE POLICY "Product reviews are publicly readable"
    ON public.product_reviews FOR SELECT
    USING (true);

  DROP POLICY IF EXISTS "Authenticated users can submit product reviews" ON public.product_reviews;
  CREATE POLICY "Authenticated users can submit product reviews"
    ON public.product_reviews FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');
END;
$$;


-- ── 3. Align Student Requests Table Schema ───────────────────
CREATE TABLE IF NOT EXISTS public.student_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  description text,
  budget numeric,
  location text,
  contact text,
  posted_by text NOT NULL DEFAULT 'Campus Student',
  status text NOT NULL DEFAULT 'open',
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_requests 
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS budget numeric,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS fulfilled_at timestamptz,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'open';

CREATE INDEX IF NOT EXISTS idx_student_requests_status_created ON public.student_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_requests_category ON public.student_requests(category);

ALTER TABLE public.student_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can read requests" ON public.student_requests;
  CREATE POLICY "Public can read requests"
    ON public.student_requests FOR SELECT
    USING (true);

  DROP POLICY IF EXISTS "Anyone can insert requests" ON public.student_requests;
  CREATE POLICY "Anyone can insert requests"
    ON public.student_requests FOR INSERT
    WITH CHECK (true);

  DROP POLICY IF EXISTS "Users can update their own requests" ON public.student_requests;
  CREATE POLICY "Users can update their own requests"
    ON public.student_requests FOR UPDATE
    USING (auth.uid() = user_id OR auth.uid() IN (SELECT id FROM public.profiles WHERE is_admin = true));
END;
$$;

SELECT 'Ratings, product reviews, and student requests successfully repaired!' AS result;
