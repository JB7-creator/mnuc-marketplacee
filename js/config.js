// ============================================================
// MNUC MARKET — config.js (Single Source of Truth)
// Load this BEFORE app.js on every page
// ============================================================

// ── Supabase Initialization ─────────────────────────────────
const SUPABASE_URL  = 'https://cyocqtxfmkdlrxtxdvyf.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5b2NxdHhmbWtkbHJ4dHhkdnlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5ODc5ODEsImV4cCI6MjA5NTU2Mzk4MX0.qbv9PmV4uOXG6Gyxbz_rQkjXDEYxbIhoOWO_nDpLQmU';

// Initialize Supabase client
window._sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    persistSession: true,
    storageKey: 'mnuc-market-auth',
    storage: window.localStorage,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

// ── Cloudinary Config ───────────────────────────────────────
const CLOUDINARY_CONFIG = {
  cloudName:      'dw9nbiwlf',
  uploadPreset:   'mnuc_market_preset',
  maxFileSize:    5242880, // 5MB
  allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
  pdfUploadPreset: 'mnuc_vault_pdfs'
};

// ── Fast Client-Side Image Compression ─────────────────────
function compressImageFast(file, maxWidth = 1200, quality = 0.8) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
      return resolve(file);
    }
    if (file.size <= 200 * 1024) {
      return resolve(file);
    }
    const reader = new FileReader();
    reader.onerror = () => resolve(file);
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => resolve(file);
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxWidth || h > maxWidth) {
          if (w > h) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          } else {
            w = Math.round((w * maxWidth) / h);
            h = maxWidth;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size < file.size) {
              const newName = (file.name || 'image').replace(/\.[^.]+$/, '.jpg');
              resolve(new File([blob], newName, { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── Shared Cloudinary Upload (Fast Compressed) ──────────────
async function uploadToCloudinary(file) {
  try {
    if (!file) return null;
    const fileToUpload = await compressImageFast(file, 1200, 0.8);
    if (fileToUpload.size > CLOUDINARY_CONFIG.maxFileSize) {
      console.warn('[MNUC] Image exceeds max size:', file.name);
      return null;
    }
    const fd = new FormData();
    fd.append('file', fileToUpload);
    fd.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
    fd.append('folder', 'mnuc-market/listings');
    const endpoint = 'https://api.cloudinary.com/v1_1/' + CLOUDINARY_CONFIG.cloudName + '/image/upload';
    const res = await fetch(endpoint, {
      method: 'POST',
      body: fd
    });
    const data = await res.json();
    if (!data.secure_url) throw new Error(data.error?.message || 'Upload failed');
    return data.secure_url;
  } catch (e) {
    console.error('[MNUC] Cloudinary upload failed:', e.message);
    return null;
  }
}

// ── M-Pesa Config ───────────────────────────────────────────
const MPESA_CONFIG = {
  stkEndpoint: '/.netlify/functions/mpesa-stk-push',
  callbackUrl: 'https://mnucmarketplace.me/.netlify/functions/mpesa-callback'
};

// ── Platform Fees ───────────────────────────────────────────
const PLATFORM = {
  listingFeeKES:    50,
  freeTierLimit:    1,
  commissionPct:    5,
  promotedWeekKES:  200,
  premiumMonthKES:  200,
  fresherBannerKES: 500,
};

// ── Admin Config ────────────────────────────────────────────
const ADMIN_EMAIL = 'admin@mnucmarketplace.me';
const ADMIN_ALERT_PHONE = ''; 
const CALLMEBOT_API_KEY = ''; 

// ── Shared Constants ────────────────────────────────────────
const MNUC_LOGO = '/assets/logo.png';
const JBEE_WHATSAPP_PHONE = '254716356483';
const SAVED_LISTINGS_KEY  = 'mnuc_saved_listing_ids';

const YEAR_OPTIONS = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Postgraduate', 'Staff'];
const COURSES = [
  'Bachelor of Commerce',
  'Economics & Finance',
  'Public Administration',
  'Education',
  'Law',
  'Hospitality Management',
  'Psychology',
  'Computer Science',
  'Information Technology',
  'Programming',
  'Statistics',
  'Mathematics',
  'Environmental Science',
  'Nursing',
  'Population Health',
  'Health Records Management',
  'Other'
];

function profileNeedsCompletion(profile) {
  if (!profile) return true;
  const empty = v => v === null || v === undefined || String(v).trim() === '';
  if (empty(profile.full_name) || empty(profile.username) || empty(profile.whatsapp_number)) return true;
  const userType = profile.user_type || 'student';
  if (userType === 'student' && (empty(profile.course) || empty(profile.year_of_study))) return true;
  return false;
}

window.YEAR_OPTIONS = YEAR_OPTIONS;
window.COURSES = COURSES;
window.profileNeedsCompletion = profileNeedsCompletion;

// ── Categories (with inline SVG icons) ─────────────────────
// Using inline SVGs ensures icons render perfectly anywhere this array is used.
const CATEGORIES = [
  { id: 'beddings',      name: 'Beddings & Household',    fresher: true,  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>' },
  { id: 'rentals',       name: 'Rentals & Accommodation', fresher: true,  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' },
  { id: 'electronics',   name: 'Electronics & Gadgets',   fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>' },
  { id: 'clothes',       name: 'Clothes & Fashion',        fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>' },
  { id: 'books',         name: 'Books & Stationery',       fresher: true,  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' },
  { id: 'food',          name: 'Food & Snacks',            fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>' },
  { id: 'study-notes',   name: 'Study Notes',              fresher: true,  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>' },
  { id: 'delivery',      name: 'Delivery',                 fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>' },
  { id: 'services',      name: 'Services',                 fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>' },
  { id: 'entertainment', name: 'Entertainment',            fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="11" x2="10" y2="11"/><line x1="8" y1="9" x2="8" y2="13"/><line x1="15" y1="12" x2="15.01" y2="12"/><line x1="18" y1="10" x2="18.01" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.152A4 4 0 0 0 17.32 5z"/></svg>' },
  { id: 'beauty',        name: 'Beauty & Personal Care',   fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V6a3 3 0 0 1 6 0v5"/><rect x="6" y="11" width="12" height="11" rx="2" ry="2"/></svg>' },
  { id: 'other',         name: 'Other / Misc',             fresher: false, icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>' },
];

// ── Fresher Season (Nov 15 – Jan 15) ────────────────────────
function isFresherSeason() {
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  return (m === 10 && d >= 15) || m === 11 || (m === 0 && d <= 15);
}

// ── Auth Helpers ────────────────────────────────────────────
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

// ── WhatsApp Admin Alerts ───────────────────────────────────
async function notifyAdminWA(message) {
  if (!CALLMEBOT_API_KEY || !ADMIN_ALERT_PHONE) return;
  try {
    const encoded = encodeURIComponent(message);
    await fetch(
      `https://api.callmebot.com/whatsapp.php?phone=${ADMIN_ALERT_PHONE}&text=${encoded}&apikey=${CALLMEBOT_API_KEY}`,
      { method: 'GET', mode: 'no-cors' }
    );
  } catch (e) {
    console.warn('[MNUC] WA alert failed (non-critical):', e.message);
  }
}

// ── Keep Supabase Alive (prevents free tier 7-day pause) ──
async function keepSupabaseAlive() {
  try {
    if (window._sb) {
      await window._sb.from('profiles').select('id').limit(1);
    }
  } catch (e) { /* silent */ }
}

// ── Daily Usage Tracker ────────────────────────────────────
function trackDailyVisit() {
  try {
    const today = new Date().toISOString().split('T')[0];
    const visits = JSON.parse(localStorage.getItem('mnuc_daily_visits') || '{}');
    visits[today] = (visits[today] || 0) + 1;
    const keys = Object.keys(visits).sort();
    if (keys.length > 14) delete visits[keys[0]];
    localStorage.setItem('mnuc_daily_visits', JSON.stringify(visits));
  } catch (e) { /* silent */ }
}

/// ── Global Exports ─────────────────────────────────────────
window.notifyAdminWA     = notifyAdminWA;
window.keepSupabaseAlive = keepSupabaseAlive;
window.sbUserToNavUser   = sbUserToNavUser;
window.getCurrentUser    = getCurrentUser;
window.currentAuthToken  = currentAuthToken;
window.CLOUDINARY_CONFIG = CLOUDINARY_CONFIG;
window.CATEGORIES        = CATEGORIES;
window.uploadToCloudinary = uploadToCloudinary;
window.compressImageFast = compressImageFast;
// ── Boot on every page load ────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  keepSupabaseAlive();
  trackDailyVisit();
});