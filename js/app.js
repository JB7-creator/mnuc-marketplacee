// ============================================================
// MNUC MARKET — app.js  (Franchise Edition)
// Built by JBEE Creations | bildadtechnologies.co.ke
// NOTE: MNUC_LOGO, CATEGORIES, JBEE_WHATSAPP_PHONE, SAVED_LISTINGS_KEY
//       are defined in config.js — do NOT redeclare them here.
// ============================================================

// ── Instant Top Progress Loader (Linear / Stripe style) ──────
const topProgress = (function() {
  let bar = null;
  function getBar() {
    if (typeof document === 'undefined') return null;
    if (!bar) {
      bar = document.getElementById('app-progress-bar');
      if (!bar && document.body) {
        bar = document.createElement('div');
        bar.id = 'app-progress-bar';
        document.body.prepend(bar);
      }
    }
    return bar;
  }
  return {
    start: function(pct = 35) {
      const b = getBar();
      if (!b) return;
      b.classList.remove('done');
      b.style.opacity = '1';
      b.style.width = pct + '%';
    },
    set: function(pct) {
      const b = getBar();
      if (!b) return;
      b.style.width = pct + '%';
    },
    done: function() {
      const b = getBar();
      if (!b) return;
      b.style.width = '100%';
      setTimeout(() => {
        b.classList.add('done');
        setTimeout(() => {
          b.style.width = '0%';
        }, 350);
      }, 150);
    }
  };
})();
if (typeof window !== 'undefined') {
  window.topProgress = topProgress;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => topProgress.start(45));
    } else {
      topProgress.start(45);
    }
  }
}

// ── Admin contact (app.js-only, not a duplicate of config.js) ─
const ADMIN_CONTACT = {
  name:    'JBEECREATIONS',
  role:    'Campus Support',
  phone:   '+254716356483',
  email:   'vectoroneke@gmail.com',
  website: 'https://jbeecreations.co.ke'
};

const PRODUCT_CATEGORIES = [
  'Beddings', 'Fashion', 'Jewellery', 'Beauty', 'Perfumes',
  'Shoes', 'Bags', 'Electronics', 'Accessories', 'Other'
];
const PRODUCT_BADGES = ['', 'Fresher Pick', 'Hot', 'New', 'Limited'];
const DEFAULT_PRODUCT_DELIVERY = 'Delivered to MNUC Gate · 1-3 days';

const PRODUCT_IMAGE_PRESETS = {
  Beddings: [
    'https://images.pexels.com/photos/3847560/pexels-photo-3847560.jpeg?auto=compress&cs=tinysrgb&w=1400',
    'https://images.pexels.com/photos/7031869/pexels-photo-7031869.jpeg?auto=compress&cs=tinysrgb&w=1400',
    'https://images.pexels.com/photos/31373203/pexels-photo-31373203.jpeg?auto=compress&cs=tinysrgb&w=1400'
  ],
  Fashion: [
    'https://images.pexels.com/photos/6045285/pexels-photo-6045285.jpeg?auto=compress&cs=tinysrgb&w=1400',
    'https://images.pexels.com/photos/5531711/pexels-photo-5531711.jpeg?auto=compress&cs=tinysrgb&w=1400'
  ],
  Electronics: [
    'https://images.pexels.com/photos/12436097/pexels-photo-12436097.jpeg?auto=compress&cs=tinysrgb&w=1400',
    'https://images.pexels.com/photos/8004014/pexels-photo-8004014.jpeg?auto=compress&cs=tinysrgb&w=1400'
  ],
  Other: [
    'https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=1400'
  ]
};

if (typeof window !== 'undefined') {
  window.PRODUCT_CATEGORIES      = PRODUCT_CATEGORIES;
  window.PRODUCT_BADGES          = PRODUCT_BADGES;
  window.DEFAULT_PRODUCT_DELIVERY = DEFAULT_PRODUCT_DELIVERY;
  window.PRODUCT_IMAGE_PRESETS   = PRODUCT_IMAGE_PRESETS;
}

const CONDITION_OPTIONS = ['Brand New', 'Like New', 'Good', 'Fair', 'For Parts'];

const DEFAULT_LISTING_IMAGES = {
  beddings:      ['https://images.pexels.com/photos/3847560/pexels-photo-3847560.jpeg?auto=compress&cs=tinysrgb&w=960'],
  food:          ['https://images.pexels.com/photos/7219747/pexels-photo-7219747.jpeg?auto=compress&cs=tinysrgb&w=960'],
  entertainment: ['https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=960'],
  rentals:       ['https://images.unsplash.com/photo-1772451433083-8f4685bdb11b?auto=format&fit=crop&w=960&q=74'],
  electronics:   ['https://images.pexels.com/photos/12436097/pexels-photo-12436097.jpeg?auto=compress&cs=tinysrgb&w=960'],
  clothes:       ['https://images.pexels.com/photos/6045285/pexels-photo-6045285.jpeg?auto=compress&cs=tinysrgb&w=960'],
  books:         ['https://images.pexels.com/photos/8296991/pexels-photo-8296991.jpeg?auto=compress&cs=tinysrgb&w=960'],
  'study-notes': ['https://images.pexels.com/photos/4778621/pexels-photo-4778621.jpeg?auto=compress&cs=tinysrgb&w=960'],
  delivery:      ['https://images.pexels.com/photos/6169659/pexels-photo-6169659.jpeg?auto=compress&cs=tinysrgb&w=960'],
  services:      ['https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=960'],
  beauty:        ['https://images.pexels.com/photos/6045285/pexels-photo-6045285.jpeg?auto=compress&cs=tinysrgb&w=960'],
  other:         ['https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=960']
};

const DEFAULT_LISTING_DESCRIPTIONS = {
  beddings:  'Clean, practical bedding for students at Mama Ngina University. Confirm size, color, and pickup with seller.',
  food:      'Fresh student-friendly food near campus. Confirm availability and timing with the seller.',
  rentals:   'Student accommodation near MNUC. Confirm rent, deposit, amenities, and viewing time with seller.',
  electronics:'Useful gadget for campus life. Confirm condition, accessories, and testing before purchase.',
  clothes:   'Fashion item for campus wear. Confirm size, color, and pickup with seller.',
  books:     'Study material for coursework. Confirm edition and condition.',
  services:  'Local service available to MNUC students. Confirm scope and price with provider.',
  beauty:    'Beauty or personal care item. Confirm product details and appointment times.',
  other:     'Campus marketplace item. Confirm details and pickup terms with seller.'
};

// ── SVG icon helper ───────────────────────────────────────────
// ── SVG icon helper ───────────────────────────────────────────
function iconHTML(name) {
  const icons = {
    bed:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.8 19.5V8.2a2.7 2.7 0 0 1 2.7-2.7h2.1a2.2 2.2 0 0 1 2.2 2.2v3.6"/><path d="M10.8 11.3h6.8a2.8 2.8 0 0 1 2.8 2.8v5.4"/><path d="M3.8 14.8h16.6"/><path d="M6.2 8.6h3.2"/><path d="M5.5 19.5v-1.6M18.5 19.5v-1.6"/></svg>',
    home:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 11.6 12 4.2l8.6 7.4"/><path d="M5.6 10.4v9.1h12.8v-9.1"/><path d="M9.1 19.5v-5.7h5.8v5.7"/></svg>',
    laptop:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5.2" y="5" width="13.6" height="9.4" rx="1.4"/><path d="M3.6 18.4h16.8l-1.6-4H5.2l-1.6 4Z"/></svg>',
    shirt:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.8 4.5h6.4l1.3 2.1 3.7 1.6-1.9 4.2-2.2-1v8.1H7.9v-8.1l-2.2 1-1.9-4.2 3.7-1.6 1.3-2.1Z"/></svg>',
    book:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 4.7h8.2a3.6 3.6 0 0 1 3.6 3.6v11.1H8.8a3.6 3.6 0 0 0-3.6-3.6V4.7Z"/><path d="M14 4.8v14.4"/></svg>',
    bowl:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.1 12.3h15.8a7.9 7.9 0 0 1-15.8 0Z"/><path d="M7.2 18.7h9.6"/></svg>',
    tools:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 5.7a4 4 0 0 0 4.8 4.8l-7.9 7.9a2.1 2.1 0 0 1-3-3l7.9-7.9Z"/></svg>',
    gamepad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.6 9h8.8a4.7 4.7 0 0 1 4.4 3.1l.8 2.3a3 3 0 0 1-5 3.1L14.8 16H9.2l-1.8 1.5a3 3 0 0 1-5-3.1l.8-2.3A4.7 4.7 0 0 1 7.6 9Z"/><path d="M8 12v3M6.5 13.5h3"/></svg>',
    beauty:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.1 20h7.8l.8-7.8H7.3L8.1 20Z"/><path d="M9.5 12.2V8.3a2.5 2.5 0 0 1 5 0v3.9"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.7"/><path d="m14.9 8.4-1.8 4.7-4 2.5 1.8-4.7 4-2.5Z"/></svg>',
    package: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/><path d="m4.5 8.8 7.5 4.3 7.5-4.3M12 13v7"/></svg>',
    search:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></svg>',
    plus:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
    heart:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.3s-7.4-4.4-8.8-9.2C2.1 7.4 4.3 4.5 7.4 4.5c1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3.1 0 5.3 2.9 4.2 6.6-1.4 4.8-7.8 9.2-7.8 9.2Z"/></svg>',
    user:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.2" r="3.5"/><path d="M5.4 20.2a6.6 6.6 0 0 1 13.2 0"/></svg>',
    shop:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18l-1.5 11.5a1 1 0 0 1-1 .9H5.5a1 1 0 0 1-1-.9L3 9Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/></svg>',
    vault:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/></svg>',
    calendar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    clipboard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="12" height="18" rx="2"/><path d="M9 4V2h6v2"/></svg>',
    message: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    tag:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/></svg>'
  };
  return `<span class="ui-icon" aria-hidden="true">${icons[name] || icons.package}</span>`;
}

function openAdminWA(listingTitle='') {
  const msg = listingTitle
    ? `Hi, I saw your listing on MNUC Market: *${listingTitle}*. Is it still available?`
    : 'Hi, I need help with MNUC Market.';
  window.open(`https://wa.me/${ADMIN_CONTACT.phone.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`, '_blank');
}

function createAdminPanel() {
  const waBtn = document.getElementById('admin-wa-btn');
  if (waBtn) waBtn.addEventListener('click', () => openAdminWA());
}

// ── Toast ─────────────────────────────────────────────────────
function toast(msg, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success:'✓', error:'✕', warning:'⚠', info:'ℹ' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `
    <span style="font-size:1.1rem;flex-shrink:0">${icons[type]||'ℹ'}</span>
    <span style="flex:1">${msg}</span>
    <span onclick="this.parentElement.remove()" style="cursor:pointer;opacity:0.5;padding:0 4px;font-size:1.1rem;flex-shrink:0">×</span>
  `;
  container.appendChild(t);
  setTimeout(() => {
    t.style.animation = 'toast-out 0.25s ease forwards';
    setTimeout(() => t.remove(), 250);
  }, duration);
}
// ── Formatting helpers ────────────────────────────────────────
function formatKES(amount) {
  return 'KES ' + Number(amount).toLocaleString('en-KE');
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.toDate   === 'function') return value.toDate().getTime();
  return Number(value) || 0;
}

function timeAgo(ts) {
  if (!ts) return '';
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60)     return 'just now';
  if (sec < 3600)   return `${Math.floor(sec/60)}m ago`;
  if (sec < 86400)  return `${Math.floor(sec/3600)}h ago`;
  if (sec < 604800) return `${Math.floor(sec/86400)}d ago`;
  return new Date(ts).toLocaleDateString('en-KE', { day:'numeric', month:'short' });
}

function getTimeAgo(value) {
  const ts = toMillis(value);
  if (!ts) return 'just now';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  const units = [
    ['year',31536000],['month',2592000],['week',604800],
    ['day',86400],['hour',3600],['minute',60]
  ];
  for (const [label, s] of units) {
    const n = Math.floor(sec / s);
    if (n >= 1) return `${n} ${label}${n===1?'':'s'} ago`;
  }
  return 'just now';
}

function initials(name='') {
  return name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2) || '?';
}
function sbUserToNavUser(user) {
  if (!user) return null;
  return {
    uid:         user.id,
    email:       user.email || '',
    displayName: user.user_metadata?.full_name
                 || user.user_metadata?.name
                 || user.email?.split('@')[0]
                 || 'Student',
    photoURL:    user.user_metadata?.avatar_url || null,
    isAnonymous: false
  };
}

async function doLogout() {
  try {
    await window._sb.auth.signOut();
    window.location.href = 'index.html';
  } catch(e) {
    toast('Could not sign out. Try again.', 'error');
  }
}

function getCat(id) {
  return CATEGORIES.find(c => c.id === id) || { name: id, icon: '📦' };
}

function navigate(page, params={}) {
  const u = new URL(page, window.location.origin);
  Object.entries(params).forEach(([k,v]) => u.searchParams.set(k,v));
  window.location.href = u.toString();
}

function getParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}

function loaderHTML(size='') {
  return `<div class="loading-screen"><div class="loader ${size}"></div><p>Loading...</p></div>`;
}
function offlineHTML() {
  return `<div class="empty-state" style="padding:40px 20px;text-align:center">
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color:#C9A227;margin-bottom:16px"><path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.56 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>
    <h3 style="font-family:var(--ff-head);color:var(--mnuc-navy);margin-bottom:8px">You're offline</h3>
    <p style="color:var(--text-muted);font-size:0.9rem">Check your connection and refresh the page.</p>
  </div>`;
}
if (typeof window !== 'undefined') {
  window.offlineHTML = offlineHTML;
}

function emptyState(icon, title, sub, action='') {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${sub}</p>${action}</div>`;
}

// ── HTML sanitisation ─────────────────────────────────────────
function sanitizeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
const escapeHTML = sanitizeHTML;

function sanitizeInput(str='', maxLen=2000) {
  return String(str).replace(/<[^>]*>/g,'').trim().slice(0, maxLen);
}

function validateListingInput(data) {
  const errors = [];
  if (!data.title || data.title.trim().length < 3)   errors.push('Title must be at least 3 characters');
  if (data.title && data.title.trim().length > 100)   errors.push('Title must be under 100 characters');
  if (data.description && data.description.trim().length > 2000) errors.push('Description must be under 2000 characters');
  if (data.price < 0 || data.price > 500000)          errors.push('Price must be between KES 0 and KES 500,000');
  if (data.phone && !/^(07|01|2547|2541)\d{8,9}$/.test(data.phone.replace(/\s/g,'')))
    errors.push('Enter a valid Kenyan phone number');
  return errors;
}

// ── Saved listings (local) ────────────────────────────────────
function getSavedListingIdsLocal() {
  try { return JSON.parse(localStorage.getItem(SAVED_LISTINGS_KEY) || '[]').filter(Boolean); }
  catch(e) { return []; }
}
function setSavedListingIdsLocal(ids=[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  try { localStorage.setItem(SAVED_LISTINGS_KEY, JSON.stringify(unique)); } catch(e) {}
  return unique;
}
function isListingSaved(id='') { return getSavedListingIdsLocal().includes(String(id)); }
function refreshSavedButtons() {
  const saved = new Set(getSavedListingIdsLocal());
  document.querySelectorAll('[data-save-listing]').forEach(btn => {
    const active = saved.has(btn.dataset.saveListing);
    btn.classList.toggle('saved', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    const label = btn.querySelector('[data-save-label]');
    if (label) label.textContent = active ? 'Saved' : 'Save';
  });
}
function savedListingButtonHTML(listingId='') {
  const id = escapeHTML(listingId);
  const saved = isListingSaved(listingId);
  // SVG Heart Icon
  const heartIcon = `<svg viewBox="0 0 24 24"><path d="M12 20.3s-7.4-4.4-8.8-9.2C2.1 7.4 4.3 4.5 7.4 4.5c1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3.1 0 5.3 2.9 4.2 6.6-1.4 4.8-7.8 9.2-7.8 9.2Z"/></svg>`;
   return `<button class="save-listing-btn ${saved?'saved':''}" type="button" data-save-listing="${id}" aria-pressed="${saved}" onclick="event.preventDefault();event.stopPropagation();toggleSaveListing('${id}')">${heartIcon}</button>`;
}
async function toggleSaveListing(listingId) {
  if (!listingId || !window._sb) return;
  const { data: { session } } = await window._sb.auth.getSession();
  const user = session?.user;
  if (!user) {
    toast('Login to save listings to your dashboard.', 'info');
    setTimeout(() => navigate('login.html', { next: location.pathname + location.search }), 700);
    return;
  }
  if (!rateLimit('save-listing-' + listingId, 1200)) return;

  const currentlySaved = isListingSaved(listingId);
  try {
    if (currentlySaved) {
      const { error } = await window._sb.from('saved_listings').delete().eq('user_id', user.id).eq('listing_id', listingId);
      if (error) throw error;
      setSavedListingIdsLocal(getSavedListingIdsLocal().filter(id => id !== listingId));
      toast('Removed from saved.', 'success');
    } else {
      const { error } = await window._sb.from('saved_listings').insert({ user_id: user.id, listing_id: listingId });
      if (error && error.code !== '23505') throw error;
      setSavedListingIdsLocal([...getSavedListingIdsLocal(), listingId]);
      toast('Listing saved.', 'success');
    }
    refreshSavedButtons();
  } catch (err) {
    toast(err.message || 'Could not update saved listing.', 'error');
  }
}
if (typeof window !== 'undefined') {
  window.toggleSaveListing = toggleSaveListing;
}

// ── WhatsApp helpers ──────────────────────────────────────────
function formatWhatsAppPhone(phone='') {
  let d = String(phone).replace(/\D/g,'');
  if (d.startsWith('0'))   d = `254${d.slice(1)}`;
  if (d.length===9 && d.startsWith('7')) d = `254${d}`;
  return d;
}
function waLink(phone, listing) {
  const msg = encodeURIComponent(`Hi, I saw your listing on MNUC Market: *${sanitizeInput(listing,100)}*. Is it still available?`);
  return `https://wa.me/${formatWhatsAppPhone(phone)}?text=${msg}`;
}

// ── Cloudinary helpers ────────────────────────────────────────
function cloudinaryFetchUrl(url='', width=400) {
  if (!url) return '';
  if (url.includes('res.cloudinary.com')) return url;
  return `https://res.cloudinary.com/${CLOUDINARY_CONFIG.cloudName}/image/fetch/f_auto,q_auto,w_${width}/${encodeURIComponent(url)}`;
}
function buildCloudinaryUrl(publicId, cloudName, w=800, h=600) {
  return `https://res.cloudinary.com/${cloudName}/image/upload/c_fill,g_auto,w_${w},h_${h},q_auto,f_auto/${publicId}`;
}
function responsiveImageSrcset(url='') {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return [360,720,1080].map(w => {
      const r = url.replace('/upload/',`/upload/c_fill,g_auto,w_${w},q_auto,f_auto/`);
      return `${r} ${w}w`;
    }).join(', ');
  }
  return '';
}
function responsiveImageAttrs(url='', sizes='(max-width:680px) 100vw, 420px') {
  const srcset = responsiveImageSrcset(url);
  return srcset ? `srcset="${escapeHTML(srcset)}" sizes="${escapeHTML(sizes)}"` : '';
}

// ── Listing normalisation ─────────────────────────────────────
function normalizeListingSellerFields(listing={}) {
  const contact = listing.sellerContact || listing.sellerPhone || listing.contact || '';
  const location = listing.location || {};
  const address  = location.address || listing.address || 'Mama Ngina University area';
  const singleImg = [listing.image_url,listing.imageUrl,listing.cover_image,listing.image].filter(Boolean);
  const rawImages = Array.isArray(listing.images) ? listing.images.filter(Boolean) : singleImg;
  const images    = rawImages.slice(0,6);
  const description = listing.description || DEFAULT_LISTING_DESCRIPTIONS[listing.category] || DEFAULT_LISTING_DESCRIPTIONS.other;
  return {
    ...listing, sellerContact:contact, sellerPhone:listing.sellerPhone||contact,
    sellerType:listing.sellerType||'Campus seller',
    sellerBio:listing.sellerBio||'Verified MNUC Market community seller.',
    location:{lat:location.lat??null,lng:location.lng??null,address},
    images, description,
    isPremiumSeller:Boolean(listing.isPremiumSeller),
    sellerVerified:Boolean(listing.sellerVerified||listing.verified),
  };
}

function isFutureTimestamp(value) { return toMillis(value) > Date.now(); }
function isPromotionActive(listing={}) {
  return Boolean(listing.promoted && (!listing.promotedUntil || isFutureTimestamp(listing.promotedUntil)));
}
function isTodayTimestamp(value) {
  const ms = toMillis(value); if (!ms) return false;
  const d = new Date(ms), n = new Date();
  return d.getFullYear()===n.getFullYear() && d.getMonth()===n.getMonth() && d.getDate()===n.getDate();
}
function sellerTrustBadges(listing={}) {
  const b = [];
  if (listing.isPremiumSeller) b.push('<span class="badge badge-purple">Premium Seller</span>');
  if (listing.sellerVerified)  b.push('<span class="badge badge-green seller-verified-badge">Verified</span>');
  if (isTodayTimestamp(listing.createdAt)) b.push('<span class="badge badge-blue">New Today</span>');
  return b.join(' ');
}
function listingCardHTML(item) {
  const safe  = escapeHTML;
  const money = formatKES(item.price);
  const img   = item.images?.[0] ? cloudinaryFetchUrl(item.images[0], 600) : '';
  const ago   = item.createdAt
    ? getTimeAgo(item.createdAt)
    : item.created_at
    ? getTimeAgo(new Date(item.created_at).getTime())
    : '';

  const imageHTML = img
    ? `<img src="${safe(img)}" alt="${safe(item.title)}" class="listing-image" loading="lazy" decoding="async">`
    : `<div class="listing-img-placeholder">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        </svg>
      </div>`;

  const savedBtn      = savedListingButtonHTML(item.id);
  const promotedBadge = item.promoted
    ? `<span class="listing-badge promoted">Featured</span>`
    : '';
  const isVerified = Boolean(item.sellerVerified || item.seller_verified);
  const verifiedBadge = isVerified
    ? `<span class="listing-badge verified" title="Verified Student Seller"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg> Verified</span>`
    : '';

  const waPhone = item.sellerPhone || item.seller_phone || '';
  const priceSub = item.priceType && item.priceType !== 'item' && item.priceType !== 'piece'
    ? ` <small class="text-muted text-xs">/${safe(item.priceType)}</small>`
    : '';

  return `
    <a href="listing.html?id=${encodeURIComponent(item.id)}" class="listing-card fade-in-up">
      <div class="listing-image-wrap">
        ${imageHTML}
        ${promotedBadge}
        ${verifiedBadge}
        ${savedBtn}
      </div>
      <div class="listing-body">
        <div class="listing-title">${safe(item.title)}</div>
        <div class="listing-price">${money}${priceSub}</div>
        <div class="listing-meta">
          ${item.condition ? `<span class="meta-tag">${safe(item.condition)}</span>` : ''}
          ${item.category  ? `<span class="meta-tag">${safe(item.category)}</span>`  : ''}
        </div>
        ${ago ? `<div class="listing-time">${ago}</div>` : ''}
      </div>
      ${waPhone ? `
      <div class="listing-card-footer">
         <button class="listing-wa-btn"
           type="button"
                  onclick="event.preventDefault();event.stopPropagation();window.open('${waLink(waPhone, item.title)}','_blank')">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
            <path d="M12 0C5.373 0 0 5.373 0 12c0 2.124.557 4.122 1.533 5.856L.057 24l6.304-1.653A11.954 11.954 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.894a9.877 9.877 0 0 1-5.031-1.378l-.361-.214-3.741.981.998-3.648-.235-.374A9.861 9.861 0 0 1 2.106 12C2.106 6.53 6.53 2.106 12 2.106c5.471 0 9.894 4.424 9.894 9.894 0 5.471-4.423 9.894-9.894 9.894z"/>
          </svg>
          Chat
        </button>
      </div>` : ''}
    </a>
  `;
}
// ── Navbar ────────────────────────────────────────────────────
function listingActionHTML(listing={}, user=null) {
  const listingId = escapeHTML(listing.id || '');
  const isOwner = Boolean(user?.uid && listing.sellerId && user.uid === listing.sellerId);
  if (isOwner) {
    return `
      <div class="listing-actions owner-actions">
        <a class="btn btn-secondary btn-sm" href="post.html?edit=${listingId}">Edit Listing</a>
        <a class="btn btn-primary btn-sm" href="post.html#pricing">Promote</a>
      </div>`;
  }
  return `
    <div class="listing-actions buyer-actions">
      <a class="btn btn-primary btn-sm" href="listing.html?id=${listingId}">Buy</a>
    </div>`;
}

// ── Navbar ────────────────────────────────────────────────────
let _navbarRendered = false;

function renderNavbar(user) {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  // ── First render: build the full shell ──
  if (!_navbarRendered) {
    nav.innerHTML = `
    <div class="navbar-inner">
      <a href="index.html" class="navbar-brand">
        <img src="${MNUC_LOGO}" alt="MNUC" class="navbar-brand-logo" onerror="this.style.display='none'">
        <div class="navbar-brand-sep"></div>
        <div class="navbar-logo">MNUC<span>Market</span></div>
      </a>
      <nav class="nav-center-links" aria-label="Primary navigation">
        <a href="index.html"  class="nav-link">${iconHTML('home')} Home</a>
        <a href="browse.html" class="nav-link">${iconHTML('search')} Browse</a>
        <a href="vault.html"  class="nav-link">${iconHTML('vault')} Vault</a>
        <a href="feed.html"   class="nav-link">${iconHTML('message')} Feed</a>
        <a href="events.html" class="nav-link">${iconHTML('calendar')} Events</a>
        <a href="deals.html"  class="nav-link">${iconHTML('tag')} Deals</a>
        <a href="requests.html" class="nav-link">${iconHTML('clipboard')} Requests</a>
        <a href="shop.html"   class="nav-link">${iconHTML('shop')} Shop</a>
      </nav>
      <div class="navbar-actions">
        <a href="post.html" class="btn btn-primary btn-sm nav-post-btn">${iconHTML('plus')} Post Listing</a>
        <div id="nav-auth-area" style="display:flex;align-items:center;gap:8px;position:relative;z-index:1100"></div>
      </div>
      <button class="mobile-menu-toggle" id="mobile-menu-toggle" type="button" aria-label="Open navigation menu" aria-expanded="false">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>
    </div>`;

    // Build mobile drawer once — never rebuild it
    if (!document.getElementById('mobile-nav-overlay')) {
      const overlay = document.createElement('div');
      overlay.id = 'mobile-nav-overlay';
      overlay.className = 'mobile-nav-overlay';
      overlay.innerHTML = `
        <aside class="mobile-nav-drawer" id="mobile-nav-drawer" aria-hidden="true">
          <button class="mobile-nav-close" id="mobile-nav-close" type="button" aria-label="Close menu">×</button>
             <nav class="mobile-nav-links" aria-label="Mobile navigation">
            <a href="index.html">${iconHTML('home')} Home</a>
            <a href="browse.html">${iconHTML('search')} Browse</a>
            <a href="shop.html">${iconHTML('shop')} Shop</a>
            <a href="vault.html">${iconHTML('vault')} Vault</a>
            <a href="feed.html">${iconHTML('message')} Feed</a>
            <a href="events.html">${iconHTML('calendar')} Events</a>
            <a href="deals.html">${iconHTML('tag')} Deals</a>
            <a href="requests.html">${iconHTML('clipboard')} Requests</a>
            <a href="search-students.html">${iconHTML('user')} Find Students</a>
            <a href="post.html">${iconHTML('plus')} Post Listing</a>
            <div id="mobile-auth-slot"></div>
          </nav>
        </aside>`;
      document.body.appendChild(overlay);
    }

    setupMobileNavDrawer();
    _navbarRendered = true;

    // Highlight active nav link
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link').forEach(link => {
      if (link.getAttribute('href') === currentPage) link.classList.add('active');
    });
  }

  // ── Every render: only swap the auth area ──
  updateNavAuthArea(user);
}

// ── Auth area swap — touch nothing else ──────────────────────
function updateNavAuthArea(user) {
  const area = document.getElementById('nav-auth-area');
  const mobileSlot = document.getElementById('mobile-auth-slot');
  if (!area) return;

  if (user) {
    const profileLabel    = escapeHTML(user.displayName || user.email || 'Profile');
    const profileInitials = escapeHTML(initials(user.displayName || user.email || 'U'));
    let cachedAv = '';
    try { cachedAv = user.uid ? (localStorage.getItem('mnuc_av_' + user.uid) || '') : ''; } catch (_) {}
    const avatarUrl = user.photoURL || cachedAv || '';
    const avatarInner = avatarUrl
      ? `<img src="${escapeHTML(avatarUrl)}" alt="${profileLabel}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`
      : profileInitials;

    const existingBtn = document.getElementById('nav-avatar-btn');
    if (!existingBtn) {
      area.innerHTML = `
        <a href="dashboard.html?tab=saved" class="nav-icon-link" title="Wishlist" aria-label="Wishlist">${iconHTML('heart')}</a>
        <button class="nav-avatar" id="nav-avatar-btn" title="${profileLabel}" aria-label="My Profile" type="button" style="overflow:hidden;padding:0">${avatarInner}</button>
        <div class="nav-dropdown hidden" id="nav-dropdown">
          <a onclick="navigate('dashboard.html')">My Dashboard</a>
          <a href="profile.html?id=${escapeHTML(user.uid || '')}">My Profile</a>
          <a onclick="navigate('dashboard.html',{tab:'listings'})">My Listings</a>
          <a onclick="navigate('dashboard.html',{tab:'saved'})">Saved Items</a>
          <span id="admin-nav-slot"></span>
          <hr>
          <a onclick="doLogout()" style="color:var(--red)">Logout</a>
        </div>`;

      const avatarBtn = document.getElementById('nav-avatar-btn');
      const dropdown  = document.getElementById('nav-dropdown');
      if (avatarBtn && dropdown) {
        avatarBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dropdown.classList.toggle('hidden');
        });
        document.addEventListener('click', function closeDropdown(e) {
          if (!dropdown.contains(e.target) && e.target !== avatarBtn) {
            dropdown.classList.add('hidden');
            document.removeEventListener('click', closeDropdown);
          }
        });
      }
    } else {
      existingBtn.innerHTML = avatarInner;
      existingBtn.title = profileLabel;
    }

    const mobProf = document.getElementById('mobile-nav-profile');
    if (mobProf && avatarUrl) {
      const ico = mobProf.querySelector('.ui-icon, img.mob-nav-av');
      if (ico) ico.outerHTML = `<img class="mob-nav-av" src="${escapeHTML(avatarUrl)}" alt="Profile" style="width:22px;height:22px;border-radius:50%;object-fit:cover;border:1.5px solid var(--mnuc-gold)">`;
    }

    // Mobile auth slot
    if (mobileSlot) {
      const profileUrl = user?.uid ? `profile.html?id=${escapeHTML(user.uid)}` : 'dashboard.html';
      mobileSlot.innerHTML = `
        <hr style="border:none;border-top:1px solid var(--border);margin:8px 0">
        <a href="${profileUrl}">${iconHTML('user')} My Profile</a>
        <a href="dashboard.html">${iconHTML('home')} My Dashboard</a>
        <a href="dashboard.html?tab=listings">${iconHTML('package')} My Listings</a>
        <a href="dashboard.html?tab=saved">${iconHTML('heart')} Saved Items</a>
               <hr style="border:none;border-top:1px solid var(--border);margin:8px 0">
        <a href="#" id="mobile-logout-btn" style="color:var(--red)">${iconHTML('user')} Logout</a>`;
      document.getElementById('mobile-logout-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        doLogout();
      });
    }

    // Check admin role — non-blocking
    addAdminNavLinkIfNeeded(user);
    
    // ── Notification Bell ──────────────────────────────────
    if (user?.uid && !document.getElementById('notif-wrap')) {
      const notifHTML = `
        <div class="notif-wrap" id="notif-wrap">
          <div class="notif-backdrop" id="notif-backdrop" onclick="document.getElementById('notif-dropdown').classList.remove('open');document.getElementById('notif-backdrop').classList.remove('open')"></div>
          <button class="notif-btn" id="notif-bell-btn" aria-label="Notifications">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            <span class="notif-badge hidden" id="notif-badge">0</span>
          </button>
          <div class="notif-dropdown" id="notif-dropdown">
            <div class="notif-head">
              <h4>Notifications</h4>
              <button class="notif-mark-all" id="notif-mark-all">Mark all read</button>
              <button class="notif-close-btn" id="notif-close-btn" aria-label="Close notifications">×</button>
            </div>
            <div class="notif-list" id="notif-list">
              <div class="notif-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path></svg>
                <p>No notifications yet</p>
              </div>
            </div>
          </div>
        </div>`;
      document.getElementById('nav-auth-area').insertAdjacentHTML('afterbegin', notifHTML);

      const notifBtn      = document.getElementById('notif-bell-btn');
      const notifDropdown = document.getElementById('notif-dropdown');
      const notifBadge    = document.getElementById('notif-badge');
      const notifList     = document.getElementById('notif-list');
      const markAllBtn    = document.getElementById('notif-mark-all');

      // Toggle dropdown
      const notifBackdrop = document.getElementById('notif-backdrop');
      let _notifTimer = null;
      const closeNotif = () => {
        notifDropdown.classList.remove('open');
        if (notifBackdrop) notifBackdrop.classList.remove('open');
        clearTimeout(_notifTimer);
      };
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = notifDropdown.classList.toggle('open');
        if (notifBackdrop) notifBackdrop.classList.toggle('open', isOpen);
        clearTimeout(_notifTimer);
        if (isOpen) {
          _fetchNotifs();
          _notifTimer = setTimeout(closeNotif, 8000);
        }
      });
      document.getElementById('notif-close-btn')?.addEventListener('click', () => {
        notifDropdown.classList.remove('open');
        if (notifBackdrop) notifBackdrop.classList.remove('open');
      });
      document.addEventListener('click', (e) => {
        if (!document.getElementById('notif-wrap')?.contains(e.target)) {
          notifDropdown.classList.remove('open');
          if (notifBackdrop) notifBackdrop.classList.remove('open');
        }
      });

      // Time ago helper
      function _notifTimeAgo(dateString) {
        const diff = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
        if (diff < 60) return 'Just now';
        if (diff < 3600) return `${Math.floor(diff/60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
        if (diff < 604800) return `${Math.floor(diff/86400)}d ago`;
        return new Date(dateString).toLocaleDateString('en-KE', { day:'numeric', month:'short' });
      }

      // Icon by type (Clean, bespoke SVG icons — no generic emojis)
      function _notifIcon(type) {
        const icons = {
          new_listing:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
          listing_approved: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
          listing_rejected: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
          paper_approved:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="12" y2="17"/></svg>',
          paper_rejected:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><line x1="9" y1="13" x2="15" y2="13"/></svg>',
          new_opportunity:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
          new_event:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
          new_deal:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/></svg>',
          listing_saved:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
          listing_contact:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
          new_follower:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>',
          new_review:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
          payment_confirmed:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
          milestone:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.45 1-1 1H7"/><path d="M14 14.66V17c0 .55.45 1 1 1h2"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>',
          promotion_live:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
          new_announcement: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
          new_request:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
          message:          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
          system:           '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
        };
        return icons[type] || icons.system;
      }

      function _notifIconClass(type) {
        if (['new_listing','new_opportunity','new_event','new_request'].includes(type)) return 'type-listing';
        if (['listing_approved','paper_approved','payment_confirmed','promotion_live','milestone'].includes(type)) return 'type-saved';
        if (['new_deal','new_announcement','listing_rejected','paper_rejected'].includes(type)) return 'type-paper';
        if (['listing_saved','listing_contact','new_follower','new_review'].includes(type)) return 'type-saved';
        if (type === 'system') return 'type-system';
        return '';
      }

      // Render list
      function _renderNotifs(notifs) {
        if (!notifs || !notifs.length) {
          notifList.innerHTML = `<div class="notif-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path></svg><p>No notifications yet</p></div>`;
          return;
        }
        notifList.innerHTML = notifs.map(n => `
          <a href="${n.link || '#'}" class="notif-item ${!n.is_read ? 'unread' : ''}" data-id="${n.id}">
            <div class="notif-icon ${_notifIconClass(n.type)}">${_notifIcon(n.type)}</div>
            <div class="notif-body">
              <div class="notif-title">${escapeHTML(n.title)}</div>
              <div class="notif-desc">${escapeHTML(n.body || '')}</div>
              <div class="notif-time">${_notifTimeAgo(n.created_at)}</div>
            </div>
          </a>`).join('');

        notifList.querySelectorAll('.notif-item').forEach(item => {
          item.addEventListener('click', async (e) => {
            e.preventDefault();
            const id = item.dataset.id;
            const link = item.getAttribute('href');
            item.classList.remove('unread');
            if (window._sb) await window._sb.from('notifications').update({ is_read: true }).eq('id', id);
            if (link && link !== '#') window.location.href = link;
          });
        });
      }

      // Update badge
      function _updateBadge(count) {
        if (count > 0) {
          notifBadge.textContent = count > 9 ? '9+' : count;
          notifBadge.classList.remove('hidden');
        } else {
          notifBadge.classList.add('hidden');
        }
      }

      // Fetch from DB
      async function _fetchNotifs() {
        if (!window._sb || !user?.uid) return;
        try {
          const ago30 = new Date(Date.now() - 30*24*60*60*1000).toISOString();
          const { count, error: countErr } = await window._sb.from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', user.uid).eq('is_read', false);
          if (!countErr) _updateBadge(count || 0);

          const { data, error: dataErr } = await window._sb.from('notifications')
            .select('*').eq('user_id', user.uid)
            .gt('created_at', ago30)
            .order('created_at', { ascending: false }).limit(10);
          
          if (!dataErr && data && data.length) {
            _renderNotifs(data);
          } else {
            // Local fallback welcome/campus update notification for new users
            const localWelcome = [
              {
                id: 'welcome-1',
                type: 'system',
                title: 'Welcome to MNUC Market!',
                body: 'Your student account is active. Browse textbooks, campus deals & room rentals.',
                link: 'browse.html',
                is_read: true,
                created_at: new Date().toISOString()
              }
            ];
            _renderNotifs(data && data.length ? data : localWelcome);
          }
        } catch (err) {
          console.warn('[Notifications] Error fetching:', err);
          _renderNotifs([]);
        }
      }

      // Mark all read
      markAllBtn.addEventListener('click', async () => {
        if (!window._sb) return;
        await window._sb.from('notifications')
          .update({ is_read: true })
          .eq('user_id', user.uid).eq('is_read', false);
        _updateBadge(0);
        notifList.querySelectorAll('.notif-item.unread').forEach(i => i.classList.remove('unread'));
      });

      // Realtime — only subscribe once per session
      if (window._sb && !window._notifChannelActive) {
        window._notifChannelActive = true;
        window._sb.channel(`notif-${user.uid}`, {
          config: { broadcast: { self: false } }
        })
          .on('postgres_changes', {
            event: 'INSERT', schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.uid}`
          }, payload => {
            const n = payload.new;
            const emptyState = notifList.querySelector('.notif-empty');
            if (emptyState) emptyState.remove();
            const items = notifList.querySelectorAll('.notif-item');
            if (items.length >= 10) items[items.length - 1].remove();
            const div = document.createElement('div');
            div.innerHTML = `<a href="${n.link || '#'}" class="notif-item unread" data-id="${n.id}">
              <div class="notif-icon ${_notifIconClass(n.type)}">${_notifIcon(n.type)}</div>
              <div class="notif-body">
                <div class="notif-title">${escapeHTML(n.title)}</div>
                <div class="notif-desc">${escapeHTML(n.body || '')}</div>
                <div class="notif-time">Just now</div>
              </div>
            </a>`;
            const newItem = div.firstElementChild;
            notifList.prepend(newItem);
            newItem.addEventListener('click', async (e) => {
              e.preventDefault();
              newItem.classList.remove('unread');
              if (window._sb) await window._sb.from('notifications').update({ is_read: true }).eq('id', n.id);
              if (n.link && n.link !== '#') window.location.href = n.link;
            });
            const cur = parseInt(notifBadge.textContent) || 0;
            _updateBadge(cur + 1);
          })
          .subscribe();

        // Release connection if tab is hidden for 5 minutes — saves Realtime slots
        setTimeout(() => {
          if (document.hidden) {
            window._sb.removeAllChannels();
            window._notifChannelActive = false;
          }
        }, 5 * 60 * 1000);
      }

      _fetchNotifs();
    }

  } else {
    // Logged out state
    area.innerHTML = `
      <a href="dashboard.html?tab=saved" class="nav-icon-link" title="Wishlist" aria-label="Wishlist">${iconHTML('heart')}</a>
      <a href="login.html" class="btn btn-secondary btn-sm">Login</a>
      <a href="signup.html" class="btn btn-primary btn-sm">Join for free</a>`;

    if (mobileSlot) {
      mobileSlot.innerHTML = `
        <a href="login.html">${iconHTML('user')} Login</a>
        <a href="signup.html">${iconHTML('plus')} Join for free</a>`;
    }
  }
}
// ── Profile completion gate ───────────────────────────────────
const PROFILE_GATE_EXEMPT = ['complete-profile', 'profile', 'privacy', 'terms', 'support', 'login', 'signup', 'admin', 'admin-shop'];

async function enforceProfileCompletion(user) {
  try {
    if (!user || !user.id || !window._sb) return;
    const page = (window.location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
    if (PROFILE_GATE_EXEMPT.includes(page)) return;
    if (window._profileGateChecked === user.id) return;
    window._profileGateChecked = user.id;

    const { data: profile, error } = await window._sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error || !profile) return;
    
    const needsCompletion = typeof window.profileNeedsCompletion === 'function'
      ? window.profileNeedsCompletion(profile)
      : (!profile.whatsapp_number || ((profile.user_type || 'student') === 'student' && (!profile.course || !profile.year_of_study)));

    if (!needsCompletion) return;

    // First-time users or users landing on Home with incomplete profile:
    // Seamlessly direct them to profile.html to complete their campus profile
    const welcomedKey = 'mnuc_welcomed_' + user.id;
    if (page === 'index' && !localStorage.getItem(welcomedKey)) {
      localStorage.setItem(welcomedKey, '1');
      window.location.replace('profile.html?id=' + encodeURIComponent(user.id) + '&complete=1');
      return;
    }

    // For other pages, show a polite, non-blocking notification banner instead of an intrusive popup modal
    showProfileNudgeBanner(user, profile);
  } catch (e) {
    console.warn('Profile gate error', e);
  }
}

function showProfileNudgeBanner(user, profile) {
  if (document.getElementById('profile-nudge-banner')) return;
  const dismissedKey = 'mnuc_nudge_dismissed_' + user.id;
  const dismissedUntil = Number(localStorage.getItem(dismissedKey) || 0);
  if (Date.now() < dismissedUntil) return;

  const banner = document.createElement('div');
  banner.id = 'profile-nudge-banner';
  banner.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:9999;width:min(calc(100% - 32px),600px);background:#0E2040;color:#fff;border-radius:14px;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:14px;box-shadow:0 10px 30px rgba(14,32,64,.35);font-size:.88rem;animation:slideUp .3s ease';

  banner.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px">
      <span style="font-size:1.25rem;line-height:1">👋</span>
      <span>Add your WhatsApp number so students can contact you for listings and requests.</span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
      <a href="profile.html?id=${encodeURIComponent(user.id)}&complete=1" style="background:#C9A227;color:#0E2040;padding:6px 12px;border-radius:8px;font-weight:700;text-decoration:none;font-size:.82rem;white-space:nowrap">Complete Profile</a>
      <button type="button" id="close-nudge-btn" aria-label="Dismiss" style="background:none;border:none;color:#94A3B8;font-size:1.2rem;cursor:pointer;padding:4px;line-height:1">&times;</button>
    </div>
  `;
  document.body.appendChild(banner);

  document.getElementById('close-nudge-btn')?.addEventListener('click', () => {
    localStorage.setItem(dismissedKey, String(Date.now() + 86400000)); // snooze 24h
    banner.remove();
  });
}


// ── Mobile drawer — wired ONCE, never re-wired ───────────────
function setupMobileNavDrawer() {
  const toggle  = document.getElementById('mobile-menu-toggle');
  const overlay = document.getElementById('mobile-nav-overlay');
  const drawer  = document.getElementById('mobile-nav-drawer');
  const close   = document.getElementById('mobile-nav-close');
  if (!toggle || !overlay || !drawer || !close) return;

  const closeDrawer = () => {
    overlay.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('mobile-nav-open');
  };

  const openDrawer = () => {
    overlay.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('mobile-nav-open');
  };

  toggle.addEventListener('click', openDrawer);
  close.addEventListener('click', closeDrawer);

  // Tap outside drawer (on the dark overlay) to close
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeDrawer();
  });

  // Close drawer when a nav link is tapped — UX standard
  drawer.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeDrawer);
  });

  // ESC key closes drawer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
  });
}

async function addAdminNavLinkIfNeeded(user) {
  const slot = document.getElementById('admin-nav-slot');
  if (!slot || !user?.uid) return;
  try {
    const { data: profile } = await window._sb.from('profiles').select('is_admin').eq('id',user.uid).single();
    if (profile?.is_admin) slot.outerHTML = `<a onclick="navigate('admin.html')">Admin Panel</a>`;
  } catch(e) { console.warn('Admin role lookup failed', e); }
}

// ── Footer ────────────────────────────────────────────────────
function renderFooter() {
  const footer = document.getElementById('footer');
  if (!footer) return;
  footer.innerHTML = `
  <div class="footer-inner">
    <div>
      <img src="${MNUC_LOGO}" alt="MNUC" class="footer-brand-logo" onerror="this.style.display='none'">
      <div class="footer-brand-name">MNUC Market</div>
      <div class="footer-brand-desc">The #1 Student Marketplace at MNUC, Kiambu. Buy, sell, and thrive.</div>
    </div>
    <div class="footer-col">
      <h4>Marketplace</h4>
      <a href="browse.html">Browse Listings</a>
      <a href="post.html">Sell Something</a>
      <a href="browse.html?cat=rentals">Find Accommodation</a>
      <a href="browse.html?cat=services">Find Services</a>
    </div>
    <div class="footer-col">
      <h4>Students</h4>
      <a href="signup.html">Create Account</a>
      <a href="dashboard.html">My Dashboard</a>
      <a href="browse.html?fresher=1">Fresher Essentials</a>
      <a href="browse.html?cat=books">Study Resources</a>
      <a href="feed.html">Campus Feed</a>
    </div>
    <div class="footer-col">
      <h4>Platform</h4>
      <a href="support.html">Support Centre</a>
      <a href="privacy.html">Privacy Policy</a>
      <a href="terms.html">Terms of Service</a>
      <a href="mailto:${ADMIN_CONTACT.email}">Contact</a>
    </div>
    <div class="footer-col footer-channel-cta">
      <h4>WhatsApp Channel</h4>
      <p>Daily campus deals and updates.</p>
      <a class="btn btn-wa btn-sm" href="https://whatsapp.com/channel/0029VbCZJsl3AzNNgRpd7u31" target="_blank" rel="noreferrer">Join Now</a>
    </div>
  </div>
  <div class="footer-bottom">
    <p><strong style="color:#dcecff;font-family:var(--ff-head)">MNUC Market</strong> — Mama Ngina University College, Kiambu · © ${new Date().getFullYear()}</p>
  </div>
  <div class="footer-credit">
    Developed by <a href="${ADMIN_CONTACT.website}" target="_blank" rel="noreferrer">JBEECREATIONS</a>
    · <a href="mailto:${ADMIN_CONTACT.email}">${ADMIN_CONTACT.email}</a>
  </div>`;
}

// ── Mobile bottom nav ─────────────────────────────────────
function createMobileBottomNav() {
  if (typeof document==='undefined' || document.getElementById('mobile-bottom-nav')) return;
  // Don't show on admin, auth, or legal pages
  const skipPages = ['admin.html','admin-shop.html','login.html','signup.html'];
  const curPage = window.location.pathname.split('/').pop() || 'index.html';
  if (skipPages.some(p => curPage.endsWith(p))) {
    document.body.classList.add('no-bottom-nav');
    return;
  }
  const path   = window.location.pathname.split('/').pop() || 'index.html';
  const params = new URLSearchParams(window.location.search);
  const active =
    path==='index.html'          ? 'home'    :
    path==='browse.html'         ? 'browse'  :
    path==='post.html'           ? 'sell'    :
    path==='feed.html'           ? 'feed'    :
    (path==='dashboard.html' && (params.get('tab')==='saved'||params.get('t')==='saved')) ? 'saved' :
    path==='profile.html'        ? 'profile' :
    path==='dashboard.html'      ? 'profile' : '';

  const nav = document.createElement('nav');
  nav.id = 'mobile-bottom-nav';
  nav.className = 'mobile-bottom-nav';
  nav.setAttribute('aria-label','Main navigation');
  nav.innerHTML = `
    <a href="index.html"
       class="mobile-nav-item ${active==='home'?'active':''}"
       data-page="home">
      ${iconHTML('home')}
      <span>Home</span>
    </a>
    <a href="browse.html"
       class="mobile-nav-item ${active==='browse'?'active':''}"
       data-page="browse">
      ${iconHTML('search')}
      <span>Browse</span>
    </a>
    <a href="post.html"
       class="mobile-nav-item mobile-nav-sell ${active==='sell'?'active':''}"
       data-page="sell">
      ${iconHTML('plus')}
      <span>Sell</span>
    </a>
    <a href="feed.html"
       class="mobile-nav-item ${active==='feed'?'active':''}"
       data-page="feed">
      ${iconHTML('message') || iconHTML('tag')}
      <span>Feed</span>
    </a>
    <a href="dashboard.html"
       class="mobile-nav-item ${active==='profile'?'active':''}"
       data-page="profile"
       id="mobile-nav-profile">
      ${iconHTML('user')}
      <span>Profile</span>
    </a>`;

  document.body.appendChild(nav);

  // Once auth resolves, point Profile tab to real profile page
  if (window._sb) {
    window._sb.auth.getSession().then(({ data: { session } }) => {
      const profileLink = document.getElementById('mobile-nav-profile');
      if (!profileLink) return;
      if (session?.user) {
        profileLink.href = `profile.html?id=${session.user.id}`;
      } else {
        // Not logged in — go to login
        profileLink.href = 'login.html';
      }
    });
  }
}
// ── Floating WhatsApp button ──────────────────────────────────
function createWhatsAppFloat() {
  if (document.getElementById('wa-float')) return;
  const a = document.createElement('a');
  a.id = 'wa-float'; a.className = 'wa-float';
  a.href = `https://wa.me/254716356483?text=${encodeURIComponent('Hello MNUC Market Support')}`;
  a.target = '_blank'; a.rel = 'noreferrer';
  a.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.02 3.2A12.65 12.65 0 0 0 5.3 22.6L3.8 28.3l5.84-1.53A12.64 12.64 0 1 0 16.02 3.2Z"/></svg><span>Chat Support</span>`;
  document.body.appendChild(a);
}

// ── Back to top ───────────────────────────────────────────────
function createBackToTopButton() {
  if (document.getElementById('back-to-top')) return;
  const btn = document.createElement('button');
  btn.id = 'back-to-top'; btn.className = 'back-to-top'; btn.type = 'button';
  btn.textContent = '↑'; btn.setAttribute('aria-label','Back to top');
  btn.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'}));
  document.body.appendChild(btn);
  const toggle = () => btn.classList.toggle('show', window.scrollY > 400);
  window.addEventListener('scroll', toggle, {passive:true});
  toggle();
}

// ── Cookie consent ────────────────────────────────────────────
function createCookieConsentBar() {
  if (localStorage.getItem('cookie_consent')==='accepted' || document.getElementById('cookie-consent-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'cookie-consent-bar'; bar.className = 'cookie-consent-bar';
  bar.innerHTML = `<span>We use cookies for login and essential features.</span>
    <div class="cookie-actions">
      <button class="btn btn-primary btn-sm" type="button">Accept</button>
      <a class="btn btn-ghost btn-sm" href="privacy.html">Privacy Policy</a>
    </div>`;
  bar.querySelector('button').addEventListener('click', () => {
    localStorage.setItem('cookie_consent','accepted');
    bar.classList.add('is-hiding');
    setTimeout(()=>bar.remove(),240);
  });
  document.body.appendChild(bar);
}

// ── WhatsApp channel banner ───────────────────────────────────
function createWhatsAppChannelBanner() {
  return; // Top WhatsApp channel banner disabled per user request
}

// ── Service worker ────────────────────────────────────────────
const VAPID_PUBLIC_KEY = 'BCtjqBioKpW27SfO-DqHIMGWTVIh2Qf94Qo62QsRHmZ9C6h5eWbkSB-CTMKfaQjoRE_2yPZy6MOPDylD5Mz4Ja4';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

  const reg = await navigator.serviceWorker.register('/sw.js').catch(() => null);
  if (!reg) return;

  // Only run on index.html
  const page = window.location.pathname.split('/').pop() || 'index.html';
  if (page !== 'index.html' && page !== '') return;

  // Wait for user session
  const { data: { session } } = await window._sb.auth.getSession();
  if (!session?.user) return;

  // Check if already subscribed
  const existing = await reg.pushManager.getSubscription();
  if (existing) {
    await _savePushSub(existing, session.user.id);
    return;
  }

  // Ask permission — custom prompt first, then browser
  const alreadyAsked = localStorage.getItem('mnuc_push_asked');
  if (alreadyAsked === 'denied') return;

  if (!alreadyAsked) {
    _showPushPrompt(reg, session.user.id);
  }
}

function _showPushPrompt(reg, userId) {
  if (document.getElementById('push-prompt')) return;

  const prompt = document.createElement('div');
  prompt.id = 'push-prompt';
  prompt.innerHTML = `
    <div id="push-prompt-inner">
      <div id="push-prompt-icon">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
      </div>
      <div id="push-prompt-text">
        <strong>Stay in the loop</strong>
        <span>Get notified when someone follows you, new listings drop, or campus updates hit — just like WhatsApp.</span>
      </div>
      <div id="push-prompt-actions">
        <button id="push-allow-btn">Allow</button>
        <button id="push-deny-btn">Not now</button>
      </div>
    </div>`;

  const style = document.createElement('style');
  style.textContent = `
    #push-prompt {
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      width: min(420px, calc(100vw - 32px));
      animation: push-slide-up 0.35s cubic-bezier(0.34,1.56,0.64,1) both;
    }
    @keyframes push-slide-up {
      from { opacity: 0; transform: translateX(-50%) translateY(24px); }
      to   { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
    #push-prompt-inner {
      background: #0E2040;
      border: 1px solid rgba(201,162,39,0.3);
      border-radius: 16px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      box-shadow: 0 8px 40px rgba(14,32,64,0.35);
    }
    #push-prompt-icon {
      background: rgba(201,162,39,0.15);
      border-radius: 12px;
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #C9A227;
    }
    #push-prompt-text {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    #push-prompt-text strong {
      color: #fff;
      font-size: 0.9rem;
      font-family: var(--ff-head);
    }
    #push-prompt-text span {
      color: rgba(255,255,255,0.6);
      font-size: 0.75rem;
      line-height: 1.4;
    }
    #push-prompt-actions {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-shrink: 0;
    }
    #push-allow-btn {
      background: #C9A227;
      color: #0E2040;
      border: none;
      border-radius: 8px;
      padding: 8px 18px;
      font-weight: 800;
      font-size: 0.82rem;
      cursor: pointer;
      font-family: inherit;
      white-space: nowrap;
    }
    #push-deny-btn {
      background: transparent;
      color: rgba(255,255,255,0.45);
      border: none;
      font-size: 0.75rem;
      cursor: pointer;
      font-family: inherit;
      text-align: center;
    }
    #push-deny-btn:hover { color: rgba(255,255,255,0.7); }
  `;
  document.head.appendChild(style);
  document.body.appendChild(prompt);

  document.getElementById('push-allow-btn').addEventListener('click', async () => {
    prompt.remove();
    localStorage.setItem('mnuc_push_asked', 'granted');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      localStorage.setItem('mnuc_push_asked', 'denied');
      return;
    }
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    }).catch(() => null);
    if (sub) await _savePushSub(sub, userId);
  });

  document.getElementById('push-deny-btn').addEventListener('click', () => {
    prompt.remove();
    localStorage.setItem('mnuc_push_asked', 'dismissed');
  });

  // Auto-dismiss after 12s
  setTimeout(() => prompt?.remove(), 12000);
};;;

async function _savePushSub(sub, userId) {
  const key = sub.toJSON();
  const { error } = await window._sb.from('push_subscriptions').upsert({
    user_id: userId,
    endpoint: key.endpoint,
    p256dh: key.keys.p256dh,
    auth: key.keys.auth
  }, { onConflict: 'user_id,endpoint' });
  if (error) console.error('Push sub save error:', error);
}



// ── Cloudinary upload (Fast Compressed) ──────────────────────
async function uploadToCloudinary(file) {
  if (!file) return null;
  if (file.size > CLOUDINARY_CONFIG.maxFileSize) { toast('Image must be under 5MB','error'); return null; }
  const compressed = await compressImage(file, 1200, 0.8);
  if (!CLOUDINARY_CONFIG.uploadPreset) { toast('Image upload not configured','error'); return null; }
  const fd = new FormData();
  fd.append('file', compressed);
  fd.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
  fd.append('folder', 'mnuc-market/listings');
  const endpoint = 'https://api.cloudinary.com/v1_1/' + CLOUDINARY_CONFIG.cloudName + '/image/upload';
  const res  = await fetch(endpoint, {method:'POST',body:fd});
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || 'Upload failed');
  return data.secure_url || buildCloudinaryUrl(data.public_id, data.cloud_name || CLOUDINARY_CONFIG.cloudName);
}

function compressImage(file, maxWidth = 1200, quality = 0.8) {
  return new Promise(resolve => {
    if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
      return resolve(file);
    }
    if (file.size <= 200 * 1024) {
      return resolve(file);
    }
    const reader = new FileReader();
    reader.onerror = () => resolve(file);
    reader.onload = e => {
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
        canvas.toBlob(blob => {
          if (blob && blob.size < file.size) {
            const newName = (file.name || 'image').replace(/\.[^.]+$/, '.jpg');
            resolve(new File([blob], newName, { type: 'image/jpeg' }));
          } else {
            resolve(file);
          }
        }, 'image/jpeg', quality);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── M-Pesa STK push ───────────────────────────────────────────
async function triggerSTKPush(phone, amount, ref, description) {
  const token = await currentAuthToken();
  const res = await fetch(MPESA_CONFIG.stkEndpoint, {
    method:'POST',
    headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`},
    body: JSON.stringify({phone,amount,listingId:ref,paymentType:description||'listing_fee'})
  });
  return res.json();
}

// ── Support / ticket helpers ──────────────────────────────────
const TICKET_CATEGORIES = ['Account Issue','Listing Problem','Payment Issue','Scam Report','Verification Request','Technical Bug','Feature Request','Other'];
const TICKET_STATUSES   = ['open','in_progress','resolved','closed'];
const TICKET_PRIORITIES = ['low','medium','high'];

function generateTicketId() {
  const d = new Date();
  const dp = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  return `TKT-${dp}-${Math.random().toString(36).substring(2,6).toUpperCase()}`;
}
function autoTicketPriority(cat='') {
  if (cat==='Scam Report'||cat==='Payment Issue') return 'high';
  if (cat==='Account Issue') return 'medium';
  return 'low';
}
function supportStatusBadgeHTML(status='open') {
  const map = {open:['badge-amber','🟡 Open'],in_progress:['badge-blue','🔵 In Progress'],resolved:['badge-green','✅ Resolved'],closed:['badge-purple','⚫ Closed']};
  const [cls,label] = map[TICKET_STATUSES.includes(status)?status:'open'];
  return `<span class="badge ticket-status-badge ${cls}">${label}</span>`;
}
function ticketPriorityBadgeHTML(priority='low') {
  const map = {high:['badge-red','🔴 High'],medium:['badge-amber','🟡 Medium'],low:['badge-green','🟢 Low']};
  const [cls,label] = map[TICKET_PRIORITIES.includes(priority)?priority:'low'];
  return `<span class="badge ticket-priority-badge ${cls}">${label}</span>`;
}

// ── Boot sequence ─────────────────────────────────────────────
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', async () => {
    // Paint unauthenticated shell immediately — no blank flash
    renderNavbar(null);
    renderFooter();
    createAdminPanel();
    createBackToTopButton();
    createWhatsAppFloat();
    createMobileBottomNav();
    createCookieConsentBar();
    createWhatsAppChannelBanner()

    if (window._sb) {
      // ── Load session immediately on boot — kills the flash ──
      window._sb.auth.getSession().then(({ data: { session } }) => {
        const user = session?.user;
        if (user && !user.email_confirmed_at) {
          window._sb.auth.signOut();
          renderNavbar(null);
          document.body.classList.add('loaded');
          window.topProgress?.done();
          return;
        }
        const navUser = user ? sbUserToNavUser(user) : null;
        renderNavbar(navUser);
        document.body.classList.add('loaded');
        window.topProgress?.done();
        if (user) {
          registerServiceWorker();
          enforceProfileCompletion(user);
          if (!user.user_metadata?.avatar_url) {
            window._sb.from('profiles').select('avatar_url').eq('id', user.id).maybeSingle().then(({ data }) => {
              if (data?.avatar_url) window.syncUserAvatar?.(data.avatar_url, user.id);
            });
          }
        }
      }).catch(() => {
        // Never sign out on error — just show logged-out navbar silently
        renderNavbar(null);
        document.body.classList.add('loaded');
        window.topProgress?.done();
      });

      // ── Keep navbar in sync on auth state changes ──
      window._sb.auth.onAuthStateChange((_event, session) => {
        const navUser = session?.user ? sbUserToNavUser(session.user) : null;
        renderNavbar(navUser);
        document.body.classList.add('loaded');
        window.topProgress?.done();
      });
    } else {
      document.body.classList.add('loaded');
      window.topProgress?.done();
    }
  });
}

// ── Beta Feedback Widget ──────────────────────────────────────
function createFeedbackWidget() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('fb-widget')) return;
  if (sessionStorage.getItem('fb_submitted') === '1') return;
  if (sessionStorage.getItem('fb_dismissed') === '1') return;

  const widget = document.createElement('div');
  widget.id = 'fb-widget';
  widget.innerHTML = `
    <div id="fb-tab" onclick="toggleFeedbackWidget()">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      Feedback
    </div>
    <div id="fb-panel" class="fb-hidden">
      <div id="fb-header">
        <span>Quick feedback</span>
        <button onclick="dismissFeedbackWidget()" aria-label="Close">×</button>
      </div>
      <div id="fb-body">
        <div class="fb-step active" id="fb-step-1">
          <div class="fb-q">How was your experience today?</div>
          <div class="fb-emoji-row">
            <button class="fb-emoji" data-val="bad" onclick="selectFb(this,'experience')">😞<span>Bad</span></button>
            <button class="fb-emoji" data-val="ok" onclick="selectFb(this,'experience')">😐<span>OK</span></button>
            <button class="fb-emoji" data-val="good" onclick="selectFb(this,'experience')">😊<span>Good</span></button>
            <button class="fb-emoji" data-val="amazing" onclick="selectFb(this,'experience')">🤩<span>Amazing</span></button>
          </div>
        </div>
        <div class="fb-step" id="fb-step-2">
          <div class="fb-q">Did you find what you were looking for?</div>
          <div class="fb-btn-row">
            <button class="fb-opt" data-val="yes" onclick="selectFb(this,'found')">Yes</button>
            <button class="fb-opt" data-val="almost" onclick="selectFb(this,'found')">Almost</button>
            <button class="fb-opt" data-val="no" onclick="selectFb(this,'found')">No</button>
          </div>
        </div>
        <div class="fb-step" id="fb-step-3">
          <div class="fb-q">What should we improve?</div>
          <div class="fb-btn-row fb-wrap">
            <button class="fb-opt" data-val="Speed" onclick="selectFb(this,'improve')">Speed</button>
            <button class="fb-opt" data-val="More listings" onclick="selectFb(this,'improve')">More listings</button>
            <button class="fb-opt" data-val="Design" onclick="selectFb(this,'improve')">Design</button>
            <button class="fb-opt" data-val="Search" onclick="selectFb(this,'improve')">Search</button>
            <button class="fb-opt" data-val="Other" onclick="selectFb(this,'improve')">Other</button>
          </div>
        </div>
        <div class="fb-step" id="fb-step-4">
          <div class="fb-q">Would you recommend MNUC Market to a friend?</div>
          <div class="fb-btn-row">
            <button class="fb-opt" data-val="definitely" onclick="selectFb(this,'recommend')">Definitely</button>
            <button class="fb-opt" data-val="maybe" onclick="selectFb(this,'recommend')">Maybe</button>
            <button class="fb-opt" data-val="no" onclick="selectFb(this,'recommend')">No</button>
          </div>
        </div>
        <div class="fb-step" id="fb-step-5">
          <div class="fb-q">Any other feedback? <span style="opacity:0.5;font-size:.8em">(optional)</span></div>
          <textarea id="fb-other" placeholder="Tell us anything..." rows="3"></textarea>
          <button class="fb-submit-btn" onclick="submitFeedback()">Submit feedback →</button>
        </div>
        <div class="fb-step" id="fb-step-done">
          <div style="text-align:center;padding:16px 0">
            <div style="font-size:2rem;margin-bottom:8px">🙏</div>
            <div style="font-weight:700;color:#0E2040;margin-bottom:4px">Thank you!</div>
            <div style="font-size:.85rem;color:#6B7280">Your feedback helps us build a better MNUC Market.</div>
          </div>
        </div>
      </div>
      <div id="fb-progress">
        <div id="fb-progress-fill"></div>
      </div>
    </div>
  `;
  document.body.appendChild(widget);
  injectFeedbackStyles();
}

const _fbData = { experience: null, found: null, improve: null, recommend: null };
let _fbStep = 1;

function toggleFeedbackWidget() {
  document.getElementById('fb-panel').classList.toggle('fb-hidden');
}
function dismissFeedbackWidget() {
  sessionStorage.setItem('fb_dismissed', '1');
  document.getElementById('fb-widget')?.remove();
}

function selectFb(btn, field) {
  const row = btn.parentElement;
  row.querySelectorAll('.fb-emoji,.fb-opt').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  _fbData[field] = btn.dataset.val;
  setTimeout(() => goFbStep(_fbStep + 1), 320);
}

function goFbStep(n) {
  document.getElementById(`fb-step-${_fbStep}`)?.classList.remove('active');
  _fbStep = n;
  const next = document.getElementById(`fb-step-${n}`);
  if (next) next.classList.add('active');
  const pct = Math.min(((n - 1) / 5) * 100, 100);
  document.getElementById('fb-progress-fill').style.width = pct + '%';
}

async function submitFeedback() {
  const other = document.getElementById('fb-other')?.value.trim() || null;
  const btn = document.querySelector('.fb-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
  try {
    const sb = window._sb;
    const { data: { session } } = await sb.auth.getSession();
    await sb.from('beta_feedback').insert({
      experience: _fbData.experience,
      found_what_looking_for: _fbData.found,
      improve: _fbData.improve,
      would_recommend: _fbData.recommend,
      other_feedback: other,
      page_url: window.location.pathname,
      user_id: session?.user?.id || null
    });
  } catch(e) { console.warn('Feedback submit error', e); }
  sessionStorage.setItem('fb_submitted', '1');
  goFbStep('done');
  setTimeout(() => document.getElementById('fb-widget')?.remove(), 3000);
}

function injectFeedbackStyles() {
  if (typeof document === 'undefined' || document.getElementById('fb-styles')) return;
  const s = document.createElement('style');
  s.id = 'fb-styles';
  s.textContent = `
    #fb-widget {
      position: fixed;
      right: 0;
      bottom: 120px;
      z-index: 8000;
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
    #fb-tab {
      background: #0E2040;
      color: #C9A227;
      padding: 10px 14px;
      border-radius: 8px 0 0 8px;
      font-size: 0.78rem;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 7px;
      letter-spacing: 0.03em;
      box-shadow: -2px 2px 12px rgba(0,0,0,0.15);
      writing-mode: vertical-rl;
      text-orientation: mixed;
      transform: rotate(180deg);
    }
    #fb-tab svg { transform: rotate(180deg); }
    #fb-panel {
      position: absolute;
      right: 42px;
      bottom: 0;
      width: 300px;
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 8px 40px rgba(14,32,64,0.18);
      border: 1px solid #E5E7EB;
      overflow: hidden;
    }
    #fb-panel.fb-hidden { display: none; }
    #fb-header {
      background: #0E2040;
      color: #fff;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 700;
      font-size: 0.88rem;
    }
    #fb-header button {
      background: none;
      border: none;
      color: rgba(255,255,255,0.7);
      font-size: 1.2rem;
      cursor: pointer;
      line-height: 1;
      padding: 0 4px;
    }
    #fb-body { padding: 16px; min-height: 120px; }
    .fb-step { display: none; }
    .fb-step.active { display: block; }
    .fb-q {
      font-size: 0.88rem;
      font-weight: 700;
      color: #0E2040;
      margin-bottom: 14px;
      line-height: 1.4;
    }
    .fb-emoji-row {
      display: flex;
      gap: 6px;
      justify-content: space-between;
    }
    .fb-emoji {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 10px 4px;
      border: 1.5px solid #E5E7EB;
      border-radius: 10px;
      background: #F9FAFB;
      cursor: pointer;
      font-size: 1.4rem;
      transition: all 0.15s;
    }
    .fb-emoji span { font-size: 0.62rem; font-weight: 700; color: #6B7280; }
    .fb-emoji:hover, .fb-emoji.selected {
      border-color: #C9A227;
      background: rgba(201,162,39,0.08);
    }
    .fb-btn-row {
      display: flex;
      gap: 8px;
    }
    .fb-wrap { flex-wrap: wrap; }
    .fb-opt {
      flex: 1;
      padding: 9px 8px;
      border: 1.5px solid #E5E7EB;
      border-radius: 8px;
      background: #F9FAFB;
      font-size: 0.78rem;
      font-weight: 700;
      color: #374151;
      cursor: pointer;
      font-family: inherit;
      transition: all 0.15s;
      white-space: nowrap;
    }
    .fb-opt:hover, .fb-opt.selected {
      border-color: #0E2040;
      background: #0E2040;
      color: #C9A227;
    }
    #fb-other {
      width: 100%;
      border: 1.5px solid #E5E7EB;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.85rem;
      font-family: inherit;
      resize: none;
      margin-bottom: 12px;
      box-sizing: border-box;
      color: #111827;
    }
    #fb-other:focus { outline: none; border-color: #0E2040; }
    .fb-submit-btn {
      width: 100%;
      padding: 12px;
      background: #C9A227;
      color: #0E2040;
      border: none;
      border-radius: 8px;
      font-weight: 800;
      font-size: 0.88rem;
      cursor: pointer;
      font-family: inherit;
      transition: background 0.15s;
    }
    .fb-submit-btn:hover { background: #b8911f; }
    #fb-progress {
      height: 3px;
      background: #F3F4F6;
    }
    #fb-progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #C9A227, #0052FF);
      width: 0%;
      transition: width 0.3s ease;
    }
    @media (max-width: 480px) {
      #fb-panel { width: 260px; right: 38px; }
    }
  `;
  document.head.appendChild(s);
}


// Show widget after 60 seconds or 3 page views
(function() {
  if (typeof sessionStorage === 'undefined') return;
  if (sessionStorage.getItem('fb_submitted') === '1') return;
  if (sessionStorage.getItem('fb_dismissed') === '1') return;
  let views = parseInt(sessionStorage.getItem('fb_views') || '0') + 1;
  sessionStorage.setItem('fb_views', views);
  if (views >= 3) {
    setTimeout(createFeedbackWidget, 3000);
  } else {
    setTimeout(createFeedbackWidget, 60000);
  }
})();

// ── Global exports ────────────────────────────────────────────
if (typeof window !== 'undefined') {
  window.toast                  = toast;
  window.rateLimit              = rateLimit;
  window.formatKES              = formatKES;
  window.timeAgo                = timeAgo;
  window.getTimeAgo             = getTimeAgo;
  window.toMillis               = toMillis;
  window.initials               = initials;
  window.getCat                 = getCat;
  window.navigate               = navigate;
  window.getParam               = getParam;
  window.loaderHTML             = loaderHTML;
  window.emptyState             = emptyState;
  window.sanitizeHTML           = sanitizeHTML;
  window.escapeHTML             = escapeHTML;
  window.sanitizeInput          = sanitizeInput;
  window.validateListingInput   = validateListingInput;
  window.waLink                 = waLink;
  window.formatWhatsAppPhone    = formatWhatsAppPhone;
  window.cloudinaryFetchUrl     = cloudinaryFetchUrl;
  window.buildCloudinaryUrl     = buildCloudinaryUrl;
  window.responsiveImageAttrs   = responsiveImageAttrs;
  window.normalizeListingSellerFields = normalizeListingSellerFields;
  window.listingCardHTML        = listingCardHTML;
  window.renderNavbar           = renderNavbar;
  window.renderFooter           = renderFooter;
  window.isPromotionActive      = isPromotionActive;
  window.sellerTrustBadges      = sellerTrustBadges;
  window.savedListingButtonHTML = savedListingButtonHTML;
  window.getSavedListingIdsLocal= getSavedListingIdsLocal;
  window.setSavedListingIdsLocal= setSavedListingIdsLocal;
  window.isListingSaved         = isListingSaved;
  window.refreshSavedButtons    = refreshSavedButtons;
  window.uploadToCloudinary     = uploadToCloudinary;
  window.triggerSTKPush         = triggerSTKPush;
  window.generateTicketId       = generateTicketId;
  window.autoTicketPriority     = autoTicketPriority;
  window.supportStatusBadgeHTML = supportStatusBadgeHTML;
  window.ticketPriorityBadgeHTML= ticketPriorityBadgeHTML;
  window.TICKET_CATEGORIES      = TICKET_CATEGORIES;
  window.TICKET_STATUSES        = TICKET_STATUSES;
  window.TICKET_PRIORITIES      = TICKET_PRIORITIES;
  window.DEFAULT_LISTING_IMAGES = DEFAULT_LISTING_IMAGES;
  window.DEFAULT_LISTING_DESCRIPTIONS = DEFAULT_LISTING_DESCRIPTIONS;
   window.createFeedbackWidget = createFeedbackWidget;
  window.offlineHTML = offlineHTML;
  window.iconHTML               = iconHTML;
  window.openAdminWA            = openAdminWA;
  window.sbUserToNavUser        = sbUserToNavUser;
  window.doLogout               = doLogout;
  window._showPushPrompt        = _showPushPrompt;
  window.toggleFeedbackWidget   = toggleFeedbackWidget;
  window.dismissFeedbackWidget  = dismissFeedbackWidget;
  window.selectFb               = selectFb;
  window.submitFeedback         = submitFeedback;
  window.notifyUser             = notifyUser;
  window.adminBroadcastToChannel= adminBroadcastToChannel;
  window._showInAppBanner       = _showInAppBanner;
}

// ══════════════════════════════════════════════════════════════
// NOTIFICATION ENGINE — Client-Side Layer
// ══════════════════════════════════════════════════════════════

// ── notifyUser() ─────────────────────────────────────────────
// Inserts a 1:1 notification row for any user_id.
// Used for client-side-only triggers (e.g. WhatsApp contact click)
// that don't have a Postgres trigger.
// Server-side triggers (listing approved, payment, saved, review,
// follow, promotion, paper, milestone, welcome) are handled
// by Postgres triggers in migration_notifications_full.sql.
//
// Usage:
//   await notifyUser(sellerId, 'listing_contact', '📱 Someone tapped your WhatsApp!', body, link, meta);
//
async function notifyUser(userId, type, title, body = '', link = '#', metadata = {}) {
  if (!userId || !window._sb) return;
  try {
    // Fire-and-forget — never block the user's action on this
    window._sb.from('notifications').insert({
      user_id:  userId,
      type:     type,
      title:    title,
      body:     body  || null,
      link:     link  || null,
      metadata: metadata || {}
    }).then(({ error }) => {
      if (error) console.warn('[Notif] Insert failed (non-critical):', error.message);
    });
  } catch (e) {
    console.warn('[Notif] notifyUser error (non-critical):', e.message);
  }
}
function syncUserAvatar(url, uid) {
  if (!url) return;
  try { if (uid) localStorage.setItem('mnuc_av_' + uid, url); } catch (_) {}
  const btn = document.getElementById('nav-avatar-btn');
  if (btn) btn.innerHTML = `<img src="${escapeHTML(url)}" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`;
  const mob = document.getElementById('mobile-nav-profile');
  if (mob) {
    const ico = mob.querySelector('.ui-icon, img.mob-nav-av');
    if (ico) ico.outerHTML = `<img class="mob-nav-av" src="${escapeHTML(url)}" alt="Profile" style="width:22px;height:22px;border-radius:50%;object-fit:cover;border:1.5px solid var(--mnuc-gold)">`;
  }
}
if (typeof window !== 'undefined') window.syncUserAvatar = syncUserAvatar;

if (typeof window !== 'undefined') window.notifyUser = notifyUser;

// ── Campus Broadcast Channel ──────────────────────────────────
// Listens for announcements, new deals, and new events pushed by
// admin in real time. Shows a dismissible in-app banner to ALL
// connected users — no DB row per user needed.
//
// Admin triggers this via: adminBroadcastToChannel(payload)
// The Supabase Realtime broadcast channel is 'mnuc-campus-feed'.
//
let _campusBroadcastActive = false;
function _initCampusBroadcast() {
  if (_campusBroadcastActive || !window._sb) return;
  _campusBroadcastActive = true;

  window._sb.channel('mnuc-campus-feed', {
    config: { broadcast: { self: false } }
  })
  .on('broadcast', { event: 'campus_alert' }, ({ payload }) => {
    if (!payload?.title) return;
    _showInAppBanner(payload.title, payload.body || '', payload.link || '', payload.type || 'info');
  })
  .on('broadcast', { event: 'new_deal' }, ({ payload }) => {
    if (!payload?.title) return;
    _showInAppBanner(
      '🔥 New Deal Near Campus!',
      payload.title + (payload.body ? ' — ' + payload.body : ''),
      payload.link || '/deals.html',
      'deal'
    );
  })
  .on('broadcast', { event: 'new_event' }, ({ payload }) => {
    if (!payload?.title) return;
    _showInAppBanner(
      '📅 New Campus Event',
      payload.title,
      payload.link || '/events.html',
      'event'
    );
  })
  .subscribe();
}

// ── In-App Banner (for broadcast notifications) ───────────────
// Shows a slim top banner that slides in and auto-dismisses.
// Type: 'info' | 'deal' | 'event' | 'warning'
const _bannerColors = {
  info:    { bg: '#1a3a5c', text: '#fff', accent: '#C9A227' },
  deal:    { bg: '#7B2D8B', text: '#fff', accent: '#f0d060' },
  event:   { bg: '#0e6655', text: '#fff', accent: '#a3e4d7' },
  warning: { bg: '#c0392b', text: '#fff', accent: '#fadbd8' }
};
function _showInAppBanner(title, body, link, type = 'info') {
  // Deduplicate — don't show the same banner twice within 60s
  const key = 'mnuc_banner_' + btoa(title).slice(0, 16);
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, '1');

  const c = _bannerColors[type] || _bannerColors.info;
  const old = document.getElementById('mnuc-campus-banner');
  if (old) old.remove();

  const banner = document.createElement('div');
  banner.id = 'mnuc-campus-banner';
  banner.setAttribute('role', 'alert');
  banner.setAttribute('aria-live', 'assertive');
  banner.style.cssText = `
    position:fixed;top:0;left:0;right:0;z-index:99999;
    background:${c.bg};color:${c.text};
    padding:10px 16px;display:flex;align-items:center;gap:10px;
    font-family:var(--ff-body,sans-serif);font-size:0.9rem;
    box-shadow:0 2px 8px rgba(0,0,0,0.25);
    animation:mnucBannerIn 0.3s ease;
  `;

  // Inject animation keyframes once
  if (!document.getElementById('mnuc-banner-style')) {
    const s = document.createElement('style');
    s.id = 'mnuc-banner-style';
    s.textContent = `
      @keyframes mnucBannerIn { from{transform:translateY(-100%);opacity:0} to{transform:translateY(0);opacity:1} }
      @keyframes mnucBannerOut{ from{transform:translateY(0);opacity:1} to{transform:translateY(-100%);opacity:0} }
    `;
    document.head.appendChild(s);
  }

  const content = link && link !== '#'
    ? `<a href="${escapeHTML(link)}" style="color:${c.accent};font-weight:700;text-decoration:none;flex:1">${escapeHTML(title)}</a>`
    : `<span style="font-weight:700;flex:1;color:${c.accent}">${escapeHTML(title)}</span>`;

  banner.innerHTML = `
    ${content}
    ${body ? `<span style="opacity:0.85;font-size:0.82rem;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHTML(body)}</span>` : ''}
    <button onclick="this.parentElement.remove()" aria-label="Dismiss" style="
      background:none;border:none;color:${c.text};opacity:0.7;font-size:1.3rem;
      cursor:pointer;padding:0 4px;line-height:1;flex-shrink:0
    ">×</button>
  `;
  document.body.prepend(banner);

  // Auto-dismiss after 12 seconds
  setTimeout(() => {
    if (banner.parentElement) {
      banner.style.animation = 'mnucBannerOut 0.3s ease forwards';
      setTimeout(() => banner.remove(), 300);
    }
  }, 12000);

  // Also show a toast for extra visibility
  if (typeof toast === 'function') toast(title, type === 'warning' ? 'warning' : 'info', 5000);
}
if (typeof window !== 'undefined') window._showInAppBanner = _showInAppBanner;

// ── Admin broadcast helper (called from admin.html) ───────────
// Sends a real-time broadcast to all connected users via the
// campus-feed channel. Does NOT require any DB row — purely ephemeral.
// Also writes to the announcements table so offline users see it on next load.
async function adminBroadcastToChannel(event, payload) {
  if (!window._sb) return;
  try {
    await window._sb.channel('mnuc-campus-feed').send({
      type: 'broadcast',
      event: event,
      payload: payload
    });
  } catch (e) {
    console.warn('[Broadcast] Channel send failed:', e.message);
  }
}
if (typeof window !== 'undefined') window.adminBroadcastToChannel = adminBroadcastToChannel;

// Boot campus broadcast channel on every page load (logged in or not)
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    // Small delay to let Supabase client initialize
    setTimeout(_initCampusBroadcast, 1500);
  });
}

// ── Rate Limiter (Fix for missing function) ─────────────────
const _rateLimits = {};
function rateLimit(key, ms = 2000) {
  const now = Date.now();
  if (_rateLimits[key] && now - _rateLimits[key] < ms) {
    toast('Please wait a moment before doing that again.', 'info');
    return false;
  }
  _rateLimits[key] = now;
  return true;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    listingActionHTML
  };
}
// Body visible immediately — auth fix above handles loaded class
// Fallback: ensure body is never invisible longer than 800ms
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  setTimeout(function() {
    if (document.body) document.body.classList.add('loaded');
    window.topProgress?.done();
  }, 800);
}
// ── Show/hide password toggle ─────────────────────────────────
function enhancePasswordFields() {
  document.querySelectorAll('input[type="password"]').forEach(input => {
    if (input.dataset.pwEnhanced) return;
    input.dataset.pwEnhanced = '1';

    const wrap = document.createElement('div');
    wrap.className = 'password-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pw-toggle';
    btn.setAttribute('aria-label', 'Show password');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = `
      <svg class="eye-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
      <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
    wrap.appendChild(btn);

    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.classList.toggle('is-showing', show);
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', enhancePasswordFields);
}