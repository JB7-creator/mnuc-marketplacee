// ============================================================
// MNUC MARKET — config.js  (single source of truth)
// Load this BEFORE app.js on every page
// ============================================================

const SUPABASE_URL  = 'https://cyocqtxfmkdlrxtxdvyf.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5b2NxdHhmbWtkbHJ4dHhkdnlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5ODc5ODEsImV4cCI6MjA5NTU2Mzk4MX0.qbv9PmV4uOXG6Gyxbz_rQkjXDEYxbIhoOWO_nDpLQmU';

// Initialize Supabase — CDN must be loaded before this file
window._sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON);

// ── Cloudinary ────────────────────────────────────────────────
const CLOUDINARY_CONFIG = {
  cloudName:      'dw9nbiwlf',
  uploadPreset:   'mnuc_market_preset',
  maxFileSize:    5242880,
  allowedFormats: ['jpg', 'jpeg', 'png', 'webp']
};

// ── M-Pesa ────────────────────────────────────────────────────
const MPESA_CONFIG = {
  stkEndpoint: '/.netlify/functions/mpesa-stk-push',
  callbackUrl:  'https://mnuc-marketplacee.netlify.app/.netlify/functions/mpesa-callback'
};

// ── Platform fees ─────────────────────────────────────────────
const PLATFORM = {
  listingFeeKES:    50,
  freeTierLimit:    1,
  commissionPct:    5,
  promotedWeekKES:  200,
  premiumMonthKES:  200,
  fresherBannerKES: 500,
};

// ── Admin ─────────────────────────────────────────────────────
const ADMIN_EMAIL = '-------';

// ── Shared constants — defined ONCE here, NOT in app.js ───────
const MNUC_LOGO           = 'https://mnu.ac.ke/wp-content/uploads/2022/02/cropped-mamangina_1.png';
const JBEE_WHATSAPP_PHONE = '254716356483';
const SAVED_LISTINGS_KEY  = 'mnuc_saved_listing_ids';

// ── Categories — defined ONCE here ───────────────────────────
const CATEGORIES = [
  { id: 'beddings',      name: 'Beddings & Household',    icon: '🛏️',  fresher: true  },
  { id: 'rentals',       name: 'Rentals & Accommodation', icon: '🏠',  fresher: true  },
  { id: 'electronics',   name: 'Electronics & Gadgets',   icon: '📱',  fresher: false },
  { id: 'clothes',       name: 'Clothes & Fashion',       icon: '👗',  fresher: false },
  { id: 'books',         name: 'Books & Stationery',      icon: '📚',  fresher: true  },
  { id: 'food',          name: 'Food & Snacks',           icon: '🍱',  fresher: false },
  { id: 'study-notes',   name: 'Study Notes',             icon: '📖',  fresher: true  },
  { id: 'delivery',      name: 'Delivery',                icon: '🚚',  fresher: false },
  { id: 'services',      name: 'Services',                icon: '💡',  fresher: false },
  { id: 'entertainment', name: 'Entertainment',           icon: '🎮',  fresher: false },
  { id: 'beauty',        name: 'Beauty & Personal Care',  icon: '🧴',  fresher: false },
  { id: 'other',         name: 'Other / Misc',            icon: '🔧',  fresher: false },
];

// ── Fresher season (Nov 15 – Jan 15) ─────────────────────────
function isFresherSeason() {
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  return (m === 10 && d >= 15) || m === 11 || (m === 0 && d <= 15);
}

// ── Auth helpers ──────────────────────────────────────────────
function sbUserToNavUser(user) {
  if (!user) return null;
  return {
    uid:         user.id,
    displayName: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Student',
    email:       user.email,
    photoURL:    user.user_metadata?.avatar_url || null,
  };
}

async function currentAuthToken() {
  const { data: { session } } = await window._sb.auth.getSession();
  if (!session) throw new Error('Login required.');
  return session.access_token;
}

async function getCurrentUser() {
  const { data: { session } } = await window._sb.auth.getSession();
  return session?.user || null;
}

window.doLogout = async function() {
  await window._sb.auth.signOut();
  window.location.href = 'login.html';
};


// ============================================================
// MNUC MARKET — WhatsApp Admin Alerts
// Paste this block at the BOTTOM of your js/config.js
// Replace YOUR_CALLMEBOT_KEY with your actual key from Step 1
// ============================================================

// ── Your alert config ────────────────────────────────────────
const ADMIN_ALERT_PHONE  = '';
const CALLMEBOT_API_KEY  = '';
// ── Core alert function ──────────────────────────────────────
// Sends a WhatsApp message to your phone silently.
// Fails gracefully — never breaks the user experience.
async function notifyAdminWA(message) {
  if (!CALLMEBOT_API_KEY || CALLMEBOT_API_KEY === 'YOUR_CALLMEBOT_KEY') return;
  try {
    const encoded = encodeURIComponent(message);
    await fetch(
      `https://api.callmebot.com/whatsapp.php?phone=${ADMIN_ALERT_PHONE}&text=${encoded}&apikey=${CALLMEBOT_API_KEY}`,
      { method: 'GET', mode: 'no-cors' }
    );
  } catch (e) {
    // Silent fail — never show error to user
    console.warn('[MNUC] WA alert failed (non-critical):', e.message);
  }
}

// ── Keep Supabase alive (prevents free tier 7-day pause) ─────
// Runs on every page load — one lightweight query, no cost
async function keepSupabaseAlive() {
  try {
    if (window._sb) {
      await window._sb.from('profiles').select('id').limit(1);
    }
  } catch (e) { /* silent */ }
}

// ── Daily usage tracker in localStorage ──────────────────────
// Shows you how active the site is without checking Supabase
function trackDailyVisit() {
  try {
    const today = new Date().toISOString().split('T')[0];
    const visits = JSON.parse(localStorage.getItem('mnuc_daily_visits') || '{}');
    visits[today] = (visits[today] || 0) + 1;
    // Keep only last 14 days
    const keys = Object.keys(visits).sort();
    if (keys.length > 14) delete visits[keys[0]];
    localStorage.setItem('mnuc_daily_visits', JSON.stringify(visits));
  } catch (e) { /* silent */ }
}

// ── Run on every page load ───────────────────────────────────
if (typeof window !== 'undefined') {
  window.notifyAdminWA     = notifyAdminWA;
  window.keepSupabaseAlive = keepSupabaseAlive;

  // Boot on every page
  document.addEventListener('DOMContentLoaded', () => {
    keepSupabaseAlive();
    trackDailyVisit();
  });
}

