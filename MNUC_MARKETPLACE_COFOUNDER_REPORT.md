# MNUC Marketplace — Co-Founder Deep Audit Report
**Compiled by:** Antigravity (Your Technical Co-Founder)  
**Date:** October 3, 2026  
**Codebase:** `/home/bildad/Downloads/MY COLLECTION/mnuc-supabase`  
**Status:** PRE-LAUNCH AUDIT — DO NOT DEPLOY WITHOUT ADDRESSING CRITICAL ISSUES

---

> [!CAUTION]
> This report is **brutally honest**. No sugarcoating. You asked for truth so you can launch in the next week. Here it is.

---

## 🔴 SECTION 1: CRITICAL TECHNICAL BUGS (Must Fix Before Launch)

### 1.1 — The `deals` Table Does NOT Exist in the Schema

**This is the biggest bug.** The `deals.html` page queries `window._sb.from('deals')` but the SQL schema (`mnuc_marketplace_schema.sql`) only has a `deal_of_day` table — which is a completely different concept (it's a single listing promoted per day, not a deals marketplace).

The admin panel (`admin.html`) has `adminAddDeal()` which does `sb.from('deals').insert(...)` — but the `deals` table has **never been created in Supabase**.

**Result:** Every deal ever posted by admin vanishes silently. The deals page always shows "No deals live yet." Students see an empty page and never come back.

**Fix needed:** Create the `deals` table in Supabase with columns:
```sql
id, business_name, deal_title, category, deal_price, original_price, description,
whatsapp, distance_from_gate, cover_image, is_featured, is_deal_of_day, is_hot,
is_active, expires_at, created_at
```

---

### 1.2 — Missing Tables in Supabase Schema (All Cause Silent Failures)

Tables referenced in frontend but **NOT in `mnuc_marketplace_schema.sql`**:

| Table | Used In | Impact |
|---|---|---|
| `deals` | `deals.html`, `admin.html` | Deals page always empty |
| `student_requests` | `requests.html`, `admin.html`, `index.html` | Requests board is broken |
| `opportunities` | `opportunities.html`, `admin.html`, `index.html` | Opportunities never load |
| `products` | `shop.html`, `admin-shop.html` | Shop shows 0 products |
| `orders` | `shop.html`, `admin-shop.html` | Orders never save |
| `product_reviews` | `shop.html` | Reviews never load |
| `events` | `events.html` | Events page always empty |
| `event_rsvps` | `events.html` | RSVP system broken |
| `follows` | `search-students.html`, `dashboard.html` | Follow system broken |
| `seller_ratings` | `dashboard.html`, `listing.html` | Activity feed broken |
| `directory` | `directory.html` | Business directory always empty |
| `push_subscriptions` | `agent-daily.js` | Push notifications broken |
| `agent_logs` | `agent-scan.js` | Agent monitoring broken |
| `broadcasts` | `dashboard.html` | Announcements tab broken |
| `support_tickets` | `dashboard.html` | My Tickets tab broken |
| `listing_payments` | (referenced in scripts) | Payment tracking broken |
| `beta_feedback` | admin | Feedback tab broken |

> [!WARNING]
> The schema only has 11 tables. The app references **30+ tables**. This means at least **half the features on the site are silently broken** — they show loading spinners or empty states, not errors, so you'd never know unless you checked Supabase logs.

---

### 1.3 — Google OAuth Bypasses the Entire Onboarding Flow

**This is a serious user data problem.**

When a student signs up with Google, they skip **all** of:
- WhatsApp number (buyers/sellers need this to contact each other)
- Year of Study
- Course
- Username selection
- Role (buyer/seller/both)
- User type (student/staff/external)

The `handle_new_user()` Postgres trigger creates a profile with only `id`, `username` (derived from email), `full_name`, and `email`. `whatsapp_number` is **NULL**.

When they try to contact a seller or post a listing — the WhatsApp number field is empty and the listing shows no contact method.

**Fix:** After Google OAuth redirect to `index.html`, detect `onboarding_done = false` and force a completion modal/page before they proceed.

---

### 1.4 — `post.html` Inserts Columns That Don't Exist

The listing insert payload includes:
- `payment_status` — column not in schema
- `mpesa_code` — column not in schema  
- `paid_duration_weeks` — column not in schema
- `expires_at` — column not in schema

The schema `listings` table only has: `id, seller_id, seller_name, seller_phone, title, description, price, price_type, category, condition, images, status, is_promoted, promoted_until, views, contact_clicks, whatsapp_share_count, search_vector, created_at, updated_at`.

**Result:** Paid listings fail to submit or save incomplete data. The paywall system is invisible because Supabase silently drops unknown columns or returns errors that aren't surfaced to the user.

---

### 1.5 — `listing.html` Has a Stripe Modal That Should NOT Be There

In `listing.html` (lines 58–80), there's a payment modal with **Stripe** as the default option. You said payments are manual M-Pesa only. This Stripe option does nothing — there's no Stripe key, no Stripe library loaded. A student who clicks "Pay via Stripe" gets a broken experience.

**Fix:** Remove the Stripe option from the payment modal immediately.

---

### 1.6 — `dashboard.html` Activity Feed References `seller_ratings` Table

The dashboard activity feed at line 701 queries `from('seller_ratings')` — this table does NOT exist in the schema (schema has `reviews`, not `seller_ratings`). The activity feed will permanently show a loading spinner.

Also `from('follows')` is used extensively in `dashboard.html` and `search-students.html` — this table doesn't exist in the schema either.

---

### 1.7 — `agent-scan.js` References `listings.user_id` — Wrong Column Name

In `agent-scan.js` line 52:
```js
.select('id, title, description, price, status, images, seller_phone, category, updated_at, user_id')
```

The column is `seller_id`, not `user_id`. This breaks the daily scan agent.

---

### 1.8 — Duplicate `<link rel="preconnect">` in Multiple Files

`admin-shop.html`, `requests.html`, and other files have duplicate `<link rel="preconnect" href="https://fonts.googleapis.com">` tags. Minor, but unprofessional and causes slightly slower page loads.

---

### 1.9 — `vault.html` Has Wrong Canonical URL

Line 8 of `vault.html`:
```html
<link rel="canonical" href="https://mnuc-marketplace.netlify.app/vault.html">
```

Every other page uses `https://mnucmarketplace.me/`. This old Netlify URL hurts SEO and confuses Google indexing.

---

### 1.10 — `requests.html` Is `noindex`

Line 8: `<meta name="robots" content="noindex">` — The requests board is hidden from Google. If students search "MNUC room needed" or "MNUC secondhand laptop" this page will never appear. Change to `index, follow`.

---

### 1.11 — Admin `deals` Tab Has an Extra Unclosed `</a>` Tag

In `admin.html` around line 107-109:
```html
<a class="adm-nav-link" id="asl-deals" onclick="showTab('deals')">
  <span class="adm-nav-icon"></span> Deals
</a>
      </a>  <!-- ← ORPHAN CLOSING TAG — HTML CORRUPTION -->
```

This is a structural HTML bug that can break the entire admin nav layout on certain browsers.

---

## 🟡 SECTION 2: THE DEALS PAGE — Your #1 Monetization Opportunity

### 2.1 — What It Is Now vs. What It Should Be

**Currently:** Empty. No table. No data. Beautifully designed but completely dead.

**What it should be:** The single most compelling daily-visit reason on the platform.

### 2.2 — How Deals Works (Once Fixed)

The deal submission flow is **admin-only** (only you post deals). This is actually the right model for launch because:
1. You control quality
2. You can charge businesses to list
3. Students trust curated deals more than random listings

**The Current Flow (when fixed):**
1. You go to `admin.html` → Deals tab
2. Fill in: Business Name, Deal Title, Category, Price, Original Price, Duration, WhatsApp, Location, Image URL
3. Click "Add Deal" → It saves to `deals` table
4. Students see it on `deals.html` with a countdown timer and WhatsApp claim button

### 2.3 — What Makes a Deal Irresistible to Broke Campus Students

> Apply **Hormozi's Value Equation**: Dream outcome × Perceived likelihood ÷ (Time delay × Effort)

The categories currently listed are perfect for MNUC Juja:
- **Food:** "Chapati + beans for KES 30 (was 50) · Mama's Kitchen near gate · Today only"
- **Printing:** "1 shilling per page · all colors same price · Gate Cyber · 6am–8pm"  
- **Laundry:** "KES 150 per load · same day · pick up from hostel A"
- **Barber:** "Fade + line up KES 120 (was 200) · Weekend only"
- **Salon:** "Braids from KES 200 · Thursdays only"

**The psychology:** Students wake up and the first thing they should think is *"let me check what deals dropped today."* The midnight countdown timer is genius — use it. It creates urgency.

### 2.4 — Monetization Structure for Deals

| Tier | Price | What They Get |
|---|---|---|
| Basic listing | KES 100/day | Listed with category chip |
| Featured | KES 200/day | Top of page, gold border, "Featured" badge |
| Deal of Day | KES 500/day | Hero section, countdown, massive visibility |

**Collection method (manual for now):** Business owner sends M-Pesa to Till `4763113`, screenshots to your WhatsApp, you post the deal. Simple. Scalable to 10 businesses per day easily.

### 2.5 — How to Get First 10 Businesses Onboarded This Week

1. Walk to every business near MNUC gate personally
2. Show them the deals page on your phone
3. Say: "For KES 100, 3,000+ students see your deal today. One customer pays it back."
4. Give first deal FREE to prove it works
5. After they see 5 WhatsApp messages from students, they'll pay next time

---

## 🟡 SECTION 3: THE MNUC SHOP — Your CBD Supply Chain Play

### 3.1 — Current Architecture (Correct But Tables Missing)

- `admin-shop.html` → You add products (title, category, buying price, markup %, stock, images via Cloudinary)
- It auto-calculates selling price: `selling = buying × (1 + markup/100)` — default 45% markup
- `shop.html` → Students browse, filter by category (Clothes, Jewellery, Beauty, Household, Belts, Accessories)
- Order modal: Student picks product → enters name + phone → chooses Pay on Delivery / M-Pesa / WhatsApp
- On submit: Saves to `orders` table (doesn't exist yet) AND opens WhatsApp with order details to your number

**The WhatsApp fallback is your lifeline.** Even when the table is broken, orders still come through WhatsApp. This is intentional and smart.

### 3.2 — The CBD Friend Supply Chain (How to Make This Work)

Your vision: Source from CBD friend → Deliver to MNUC Gate → Students collect.

**What to stock first (proven campus sellers):**
1. **Bedsheets & pillowcases** — Every fresher needs them, nobody brings enough
2. **Bale clothes (thrift fashion)** — Hoodies, joggers, oversized tees
3. **Perfumes (small 30ml bottles)** — KES 150–300, high margin
4. **Jewellery** — Earrings, chains. Low weight, high markup
5. **Phone accessories** — Cables, earphones, screen protectors
6. **Room essentials** — Extension cords, desk lamps, small fans

**Delivery logistics:**
- You collect from CBD friend on specific days (e.g., Monday & Thursday)
- Orders placed before midnight → delivered 2 days later
- Delivery point: MNUC Gate or a specific hostel notice board
- WhatsApp your personal number with each order

### 3.3 — Image Quality Is the #1 Trust Killer

The current shop uses **Pexels/Unsplash stock photos**. Students will know instantly these aren't real products you're selling. This destroys trust.

**Fix before launch:**
- Take real photos of the actual items your CBD friend has
- Flat lay on a clean background (white bedsheet works)
- Show actual product, actual color, actual texture
- Use WhatsApp quality is fine — just real

### 3.4 — Product Listing Gaps to Fix

The admin product form has no field for:
- Sizes/variants (critical for clothes)
- Colors available
- Estimated restocking date when out of stock
- Return/exchange policy

Students will ask these on WhatsApp anyway, but having them on the listing reduces friction.

### 3.5 — Manual Payment Flow (Current Reality)

Since M-Pesa integration is pending:

1. Student orders → WhatsApp notification comes to you
2. You confirm order via WhatsApp reply
3. Student sends M-Pesa to your number / pays on delivery
4. You confirm payment, arrange delivery

**Make this explicit on the shop page.** Currently the "M-Pesa" option in the order modal implies automation. Add a note: *"Pay on delivery or send M-Pesa to 07XX XXX XXX — we'll confirm via WhatsApp."*

---

## 🟡 SECTION 4: OPPORTUNITIES vs REQUESTS — The Orphan Problem

### 4.1 — What Actually Happened

**Opportunities** is a completely separate page (`opportunities.html`) with its own table, its own hero, its own tabs (All / Internships / Part-time / Gigs), and its own post modal. It's **disconnected from Requests**.

**The founder expected:** Opportunities to appear inside Requests, probably as a tab or section.

**What actually exists:**
- `requests.html` → Student demand board (I need a room, I need notes, I need a charger)
- `opportunities.html` → Jobs/gigs/internships board (Employer offers work)

These are **semantically different** — Requests is "I WANT" and Opportunities is "I OFFER WORK." They should NOT be merged.

### 4.2 — The Real Problem: Neither Is Prominent Enough

Both pages exist in the navbar, but students don't understand the difference. The naming is confusing.

**Recommended renaming:**
- `requests.html` → **"Wanted Board"** or **"Campus Board"** — "What MNUC needs"
- `opportunities.html` → **"Jobs & Gigs"** — "Earn money near campus"

### 4.3 — Why Opportunities Seems "Broken"

The `opportunities` table likely doesn't exist in Supabase (not in schema). The page queries `sb.from('opportunities')` — if the table isn't there, it shows the empty state ("No opportunities yet"). This is why it seems broken — it's not the page, it's the missing table.

### 4.4 — Why Requests Seems Like It Should Show Opportunities

On `index.html` (homepage), both sections appear one after the other:
```
"What Students Need" → links to requests.html
"Opportunities" → links to opportunities.html
```

The founder may have seen opportunities on the homepage and thought they were part of Requests. They're separate sections correctly placed.

---

## 🟡 SECTION 5: LOGIN & SIGNUP — What to Fix

### 5.1 — Remove Google Sign-In Button (You Asked For This)

The founder explicitly asked to remove Google sign-in. Both `login.html` and `signup.html` have prominent Google buttons.

**Impact of removing:**
- Users must use email/password only
- You lose the convenience of one-click login
- But you gain: WhatsApp number collected at signup (critical for the platform to work)
- Students won't accidentally create accounts without providing their contact info

**Recommendation:** Keep email/password. Remove Google. The WhatsApp number is non-negotiable for this marketplace.

### 5.2 — Remove Year of Study from Signup (You Asked For This)

Currently `year_of_study` is required for students in Step 2. The founder wants it removed.

**Impact:** 
- Faster signup (less friction = more signups)
- But you lose the ability to filter the directory by year
- You lose the ability to target "fresher" deals to Year 1s specifically

**Decision:** Remove as required field, make it optional or remove entirely. The `search-students.html` page filters by year — that still works if students optionally fill it later in their profile.

### 5.3 — Signup Has a Logic Bug for Non-Students

In Step 2, when user selects "MNUC Staff" or "Outside Vendor" as user type, the `student-fields` div is hidden. But the `btn-next-2` handler still checks:
```js
if (userType === 'student') {
  if (!course) return toast('Select your course.', 'error');
  if (!year) return toast('Select your year of study.', 'error');
}
```

This is correct — staff/vendor skip that. But the `onboarding_done` field is never set to `true` after signup completes. Every Google OAuth user also has `onboarding_done = false`. This means the daily agent nudges every single user to complete onboarding forever.

### 5.4 — Email Verification Is Blocking Legitimate Users

The signup sends a verification email. The login flow at line 144 checks `user.email_confirmed_at` and blocks unverified users. But many Kenyan phone-based email services (Gmail on Safaricom data) sometimes delay verification emails or they go to spam.

**Fix:** Consider a 7-day grace period where unverified accounts can still browse and contact sellers, but can't post listings.

---

## 🟡 SECTION 6: DASHBOARD — What's Good, What's Broken

### 6.1 — What's Good

- The dashboard structure is excellent: Overview → Listings → Saved → Reviews → Pricing → Profile → Announcements → Tickets
- The stats (Views, WhatsApp Clicks, Saved Items) are well-thought-out seller metrics
- The "Hustle Pass" (KES 200/month for unlimited listings) is a great recurring revenue product
- The Boost card (KES 200/week for 5x more views) is well-priced for students

### 6.2 — What's Broken

- **Activity Feed** (follows, saves, reviews) — uses non-existent tables (`follows`, `seller_ratings`). Always shows spinner.
- **"Who's Active"** strip — also queries missing tables. Dead.
- **My Tickets tab** — queries `support_tickets` table that doesn't exist in schema.
- **Announcements tab** — queries `broadcasts` table not in schema (schema has `announcements`, but code uses `broadcasts`).
- **Pricing tab** — Static content, this one works.

### 6.3 — Profile Editing

The profile form in dashboard lets users update: full name, WhatsApp, bio, course, year, interests, avatar, admission number. This is comprehensive and good. The Cloudinary avatar upload is wired correctly through the existing upload preset.

---

## 🟡 SECTION 7: BROWSE, LISTING, POST PAGES — Quick Findings

### Browse (`browse.html`)
- ✅ Filtering by category works
- ✅ Search works
- ⚠️ "Lost & Found" category filter (`?cat=lost-found`) — this category doesn't exist in the listings schema. The schema accepts: `electronics, books, clothes, food, services, beddings, rentals, beauty, entertainment, other`. "Lost-found" will always return 0 results.

### Listing Detail (`listing.html`)
- ✅ Shows listing details, seller info, contact buttons
- ❌ Stripe payment option present (should be removed)
- ❌ `seller_ratings` query will fail (table doesn't exist)
- ✅ Save/Unsave (saved_listings) works — table exists in schema
- ✅ Report listing works — `reports` table exists in schema

### Post Listing (`post.html`)
- ✅ 4-step flow is well-designed
- ✅ Free tier (1 listing) + paid tiers is smart
- ❌ Inserts non-existent columns: `payment_status, mpesa_code, paid_duration_weeks, expires_at`
- ⚠️ The condition dropdown has "Brand New, Like New, Good, Fair, For Parts" but schema enum is `new, used, exchange` — mismatch will cause insert failures
- ✅ Cloudinary image upload is correctly wired

---

## 🟡 SECTION 8: RETENTION PSYCHOLOGY — How to Make Students Come Back Daily

### 8.1 — The Hook Model for MNUC Marketplace

Using Nir Eyal's Hook (Trigger → Action → Variable Reward → Investment):

**Trigger (External → Internal):**
- WhatsApp group message: "New deals on MNUC Market 🔥" sent by you daily at 7am
- Word of mouth: "Nilikuta room hapa" / "Nilinunua notes hapa"
- Eventually internal: student wakes up and thinks "let me check deals"

**Action (Make it easy):**
- Direct URL: `mnucmarketplace.me/deals` — share this specifically, not homepage
- PWA install prompt (sw.js is already implemented!) — home screen icon = more opens
- No login needed to browse (deals, listings, vault are public)

**Variable Reward (Unpredictable = Addictive):**
- New deals every day at midnight (already built with countdown timer!)
- Random students posting items (never know what shows up)
- Requests board — someone always needs something you might have
- Events changing weekly

**Investment (Make users put in work = they come back):**
- Posting a listing (they'll check if it got views/clicks)
- Saving items to wishlist (they'll come back to check if price dropped)
- Following a seller (they come back to see new listings)
- RSVP to an event (they come back to re-check details)

### 8.2 — The Daily Habit Loop (Specific Actions)

Build this exact loop:

1. **7:00 AM** — WhatsApp broadcast: "Today's Campus Deals 🔥 [link]"
2. **Student opens deals page** — sees food deal, printing deal
3. **Student claims deal** — WhatsApp tap, direct to business
4. **Student browses listings** — sees something they want
5. **Student saves it or contacts seller** — invested
6. **Student posts a request** — "Looking for Year 2 CS notes"
7. **Seller sees request** — logs in to contact student
8. **Loop repeats tomorrow**

### 8.3 — The 3 Reasons Students Will PAY

From Hormozi: People pay to reduce **pain**, increase **pleasure**, or gain **status**.

| Product | Pain Removed | Price |
|---|---|---|
| Paid listing (beyond 1 free) | "I've been trying to sell this for weeks" | KES 50–100/week |
| Featured listing | "My listing is buried under 50 others" | KES 200/week |
| Hustle Pass | "I sell things regularly and need unlimited posts" | KES 200/month |
| Shop order | "I need this delivered to campus without going CBD" | Product price + convenience |
| Deal slot | "I want 3,000 students to know my business today" | KES 100–500/day |

### 8.4 — What Kills Retention (Things to Fix Immediately)

1. **Empty states everywhere** — When tables don't exist, users see "No deals yet" / "No events" on every page. First-time visitors assume the platform is dead and never return.
2. **Stock photos in the Shop** — Kills trust instantly. Real photos only.
3. **Google sign-in confusion** — Users who sign in with Google have no WhatsApp number, can't properly contact sellers, get confused.
4. **No WhatsApp channel promotion** — You have a WhatsApp channel link in the deals page footer. Put it on the homepage. Every student who joins it is a recurring user.
5. **Broken activity feed** — Dashboard feels dead. Fix the tables and it becomes a reason to return.

---

## 🟡 SECTION 9: BACKGROUND AGENTS — Halt or Fix

### 9.1 — What the Agents Do

Three scheduled Netlify functions run automatically:

| Agent | Schedule | Purpose |
|---|---|---|
| `agent-scan` | Daily midnight | Scores listings for quality, nudges incomplete profiles, auto-flags suspicious content |
| `agent-vault` | Daily 3am | Manages academic vault |
| `agent-daily` | Daily 4am | Sends daily summaries |

### 9.2 — Why You Should Halt Them For Now

1. `agent-scan` queries `agent_logs`, `listings.user_id` (wrong column) — will error every single night
2. `agent-daily` sends WhatsApp/Telegram notifications — might be sending broken messages to users
3. `agent-scan` checks `onboarding_done.eq.false` — will flag EVERY user (since no one completes onboarding via Google)
4. They cost Netlify function invocations (free tier limited)
5. When they fail, no one knows — there's no error monitoring

**How to halt:** In `netlify.toml`, comment out the `schedule` lines:
```toml
# [functions.agent-scan]
#   schedule = "0 0 * * *"
```

Re-enable once the missing tables are created and columns are fixed.

---

## 🟡 SECTION 10: GENERIC CONTENT — Purge It

### Things That Make the Platform Feel Fake

1. **Pexels/Unsplash stock photos as listing images** — The `DEFAULT_LISTING_IMAGES` in `app.js` shows stock photos when a listing has no image. A bedsit listing showing a luxury Airbnb photo destroys credibility.

2. **"MNUC Market Curation" as a seller in seeded data** — The seed script `seed_marketplace_ecosystem.js` creates listings attributed to a fake "MNUC Market Curation" seller. Real students don't exist yet in the database — this creates a false sense of activity.

3. **Default listing descriptions are too polished** — "Clean, practical bedding for students at Mama Ngina University. Confirm size, color, and pickup with seller." This reads like a template, not a real student. Let descriptions be raw.

4. **`admin-shop.html` title says "JBEE Store Admin"** — The favicon shows "J". Students who find this page know who the admin is. Consider anonymizing it.

5. **No real MNUC campus photos** — The hero backgrounds use CSS gradients. A real photo of the MNUC library, gate, or students on campus would instantly make this feel 10x more authentic.

6. **The `assets/` folder** only has `logo.png`, `mnuc-library.jpg`, and `campus-bg.jpg` — use `mnuc-library.jpg` as a real hero background instead of CSS gradients.

---

## 🟢 SECTION 11: WHAT'S ACTUALLY GOOD (Don't Touch These)

1. **Overall design system** — Navy (#0E2040) + Gold (#C9A227) color palette is premium and distinct. Doesn't look like a template.
2. **Deals countdown timer** — Genius mechanism. Keep it.
3. **WhatsApp-first contact system** — Right for the Kenyan market. No in-app messaging complexity.
4. **Academic Vault** — This is a genuine MNUC-specific value prop. Past papers, CATs, notes = daily active users. No other platform has this for MNUC specifically.
5. **Hustle Pass** product — KES 200/month recurring revenue. Price is right for a student seller.
6. **Till Number (4763113)** for payment — Manual but functional. M-Pesa deeplink in post.html is smart.
7. **Service Worker (sw.js)** — PWA is set up. Students can add to home screen = better retention.
8. **Post listing flow (4 steps)** — Clean, mobile-friendly wizard is well-designed.
9. **Admin panel** — Comprehensive. Listings, Events, Vault, Requests, Opportunities, Deals, Users, Verification, Reports all in one place.
10. **Events page** — Beautiful UI. RSVP system, countdown to event, campus vs. Nairobi split is smart.

---

## 🔵 SECTION 12: PRE-LAUNCH PRIORITY CHECKLIST

### This Week (Must-Do Before Launch)

- [ ] **Create all missing Supabase tables** (`deals`, `student_requests`, `opportunities`, `products`, `orders`, `product_reviews`, `events`, `event_rsvps`, `follows`, `seller_ratings`/`reviews` alias, `directory`, `broadcasts`, `support_tickets`)
- [ ] **Add missing columns to `listings`** (`payment_status`, `mpesa_code`, `paid_duration_weeks`, `expires_at`)
- [ ] **Fix `listings.condition` enum mismatch** (form sends "Brand New", schema expects "new")
- [ ] **Remove Google sign-in buttons** from `login.html` and `signup.html`
- [ ] **Remove Year of Study as required field** in signup (make optional)
- [ ] **Add onboarding completion redirect** after email signup and after Google OAuth
- [ ] **Remove Stripe from `listing.html` payment modal**
- [ ] **Fix orphan `</a>` tag in `admin.html`** (line ~109)
- [ ] **Fix vault canonical URL** from `netlify.app` to `mnucmarketplace.me`
- [ ] **Change `requests.html` to `index, follow`** robots meta
- [ ] **Halt all Netlify scheduled agents** until tables are fixed
- [ ] **Replace stock photos** in Shop with real product photos
- [ ] **Add 5 real deals** to the platform so it's not empty at launch
- [ ] **Post 5 real listings** (your own items or friends') so homepage isn't empty
- [ ] **Upload at least 10 real exam papers** to Academic Vault — this is your killer feature

### Next Week (Post-Launch Improvements)
- [ ] Google OAuth onboarding completion modal
- [ ] Restore background agents with fixed table references  
- [ ] WhatsApp broadcast channel link prominently on homepage
- [ ] PWA install prompt on mobile after 30 seconds
- [ ] "Share to WhatsApp Status" button on every listing and deal

---

## 🔵 SECTION 13: REVENUE PROJECTIONS (Being Honest)

With 100 active students in Week 1:

| Revenue Stream | Realistic Week 1 | Month 1 |
|---|---|---|
| Listing fees (beyond free tier) | KES 0–500 | KES 2,000–5,000 |
| Deal slots (5 businesses × KES 100) | KES 500/day | KES 10,000–15,000 |
| Shop orders (10 orders × KES 500 avg) | KES 5,000 | KES 20,000–40,000 |
| Hustle Pass subscriptions | KES 0 | KES 2,000–4,000 |
| **Total Month 1 (conservative)** | — | **KES 30,000–60,000** |

> [!NOTE]
> The Shop is where the real money is in Month 1. Deals is where daily habit forms. Listings is what brings new users. All three need each other.

---

## CONCLUSION

**The bones of this platform are excellent.** The design is campus-authentic, the feature set is right, the WhatsApp-first approach is correct for Kenya, and the Academic Vault is a genuinely unique moat.

**The single biggest problem is a database mismatch.** Half the features are silently broken because tables were designed separately from the SQL schema. Fix the schema first — everything else flows from that.

**The second biggest problem is empty states.** A marketplace with no products, no deals, and no listings is not a marketplace. Spend 2 days before launch manually seeding: 5 deals, 10 listings, 10 exam papers, 2–3 shop products. Users need to see life.

**You are the co-founder and the first merchant.** Your CBD friend's products, your admin-posted deals, your own exam papers in the vault — these are what make it real. The platform doesn't sell itself until real humans are doing real transactions on it.

Ship it. Fix the critical bugs. Seed the data. Launch to your campus WhatsApp groups. Get 50 signups in week 1. Iterate from there.

---

*Report compiled through direct forensic audit of all 22 HTML pages, 3 JS files, 14 Netlify functions, 1 SQL schema, and 8 seed/script files.*
