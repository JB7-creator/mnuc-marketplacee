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
const ADMIN_ALERT_PHONE  = '254716356483';   // your WA number, no +
const CALLMEBOT_API_KEY  = '4435320';  // from CallMeBot setup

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

// ============================================================
// HOW TO USE notifyAdminWA() IN EACH PAGE
// Copy the relevant snippet into the right place in each file:
// ============================================================

// ── events.html — in submitPulsePost(), after successful insert:
/*
await notifyAdminWA(
  `🔔 *MNUC Market Alert*\n\n` +
  `New Pulse Post needs approval!\n` +
  `👤 From: ${name}\n` +
  `📂 Category: ${EP.pulseCategory}\n` +
  `💬 "${content.slice(0,100)}${content.length>100?'…':''}"\n\n` +
  `👉 Open admin.html to approve or reject.`
);
*/

// ── vault.html — in submitPaperUpload(), after successful insert:
/*
await notifyAdminWA(
  `📚 *MNUC Market Alert*\n\n` +
  `New Vault paper needs review!\n` +
  `📖 Course: ${courseCode} – ${courseName}\n` +
  `🏫 Institution: ${institution}\n` +
  `📅 Year: ${year} | ${semesterLabel(semester)}\n` +
  `👤 Uploaded by: ${uploaderName}\n\n` +
  `👉 Open admin.html to approve or reject.`
);
*/

// ── events.html — in rsvpEvent(), after successful RSVP:
/*
const eventTitle = EP.events.find(e => e.id === id)?.title || 'an event';
await notifyAdminWA(
  `🎉 *MNUC Market Alert*\n\n` +
  `New RSVP!\n` +
  `👤 Student: ${EP.profile?.full_name || EP.user.email}\n` +
  `🎯 Event: ${eventTitle}\n\n` +
  `Now ${EP.events.find(e=>e.id===id)?.rsvp_count || '?'} students going.`
);
*/

// ── shop.html / app.js — when a new user registers (in auth state change):
/*
// In your onAuthStateChange, detect NEW users:
if (_event === 'SIGNED_IN' && session?.user) {
  const isNew = session.user.created_at === session.user.last_sign_in_at;
  if (isNew) {
    await notifyAdminWA(
      `🆕 *MNUC Market Alert*\n\n` +
      `New student joined!\n` +
      `📧 ${session.user.email}\n` +
      `⏰ ${new Date().toLocaleTimeString('en-KE')}\n\n` +
      `Check admin.html for their profile.`
    );
  }
}
*/

// ── deals.html — in grabDeal(), after successful insert:
/*
const dealName = DL.deals.find(d=>d.id===dealId)?.deal_title || 'a deal';
await notifyAdminWA(
  `🔥 *MNUC Market Alert*\n\n` +
  `Deal grabbed!\n` +
  `🎯 "${dealName}"\n` +
  `👤 User: ${DL.user.email}\n` +
  `⏰ ${new Date().toLocaleTimeString('en-KE')}`
);
*/
// Expose everything globally so app.js and inline scripts can use them
window.sbUserToNavUser  = sbUserToNavUser;
window.currentAuthToken = currentAuthToken;
window.getCurrentUser   = getCurrentUser;
window.SUPABASE_URL     = SUPABASE_URL;
window.SUPABASE_ANON    = SUPABASE_ANON;
window.MNUC_LOGO        = MNUC_LOGO;
window.JBEE_WHATSAPP_PHONE = JBEE_WHATSAPP_PHONE;
window.SAVED_LISTINGS_KEY  = SAVED_LISTINGS_KEY;
window.CATEGORIES          = CATEGORIES;
window.CLOUDINARY_CONFIG   = CLOUDINARY_CONFIG;
window.MPESA_CONFIG        = MPESA_CONFIG;
window.PLATFORM            = PLATFORM;
window.ADMIN_EMAIL         = ADMIN_EMAIL;
window.isFresherSeason     = isFresherSeason;