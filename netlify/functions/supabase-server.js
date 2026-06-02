const fetch = require('node-fetch');

function envValue(key, fallback = '') {
  const raw = process.env[key];
  if (raw === undefined || raw === null) return fallback;
  return String(raw).trim().replace(/,$/, '').replace(/^['"]|['"]$/g, '');
}

function supabaseConfig() {
  const url = envValue('SUPABASE_URL') || envValue('NEXT_PUBLIC_SUPABASE_URL');
  const serviceKey = envValue('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = envValue('SUPABASE_ANON_KEY') || envValue('NEXT_PUBLIC_SUPABASE_ANON_KEY') || serviceKey;
  if (!url || !serviceKey) {
    throw Object.assign(new Error('Supabase server credentials are not configured.'), { statusCode: 503 });
  }
  return { url: url.replace(/\/$/, ''), serviceKey, anonKey };
}

async function supabaseRequest(path, options = {}) {
  const { url, serviceKey } = supabaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = data?.message || data?.error || `Supabase request failed (${res.status})`;
    throw Object.assign(new Error(message), { statusCode: res.status, details: data });
  }
  return data;
}

async function requireUser(event) {
  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) throw Object.assign(new Error('Login required.'), { statusCode: 401 });

  const { url, anonKey } = supabaseConfig();
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${match[1]}`
    }
  });
  const user = await res.json().catch(() => null);
  if (!res.ok || !user?.id) {
    throw Object.assign(new Error('Invalid login token.'), { statusCode: 401 });
  }
  return { uid: user.id, id: user.id, email: user.email || '' };
}

function nowIso() {
  return new Date().toISOString();
}

async function getById(table, id) {
  const rows = await supabaseRequest(`${table}?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
  return rows?.[0] || null;
}

async function selectOne(table, query) {
  const rows = await supabaseRequest(`${table}?${query}&select=*&limit=1`);
  return rows?.[0] || null;
}

async function selectMany(table, query) {
  return supabaseRequest(`${table}?${query}&select=*`);
}

async function insertRow(table, row) {
  const rows = await supabaseRequest(table, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row)
  });
  return rows?.[0] || null;
}

async function updateRows(table, query, patch) {
  return supabaseRequest(`${table}?${query}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(patch)
  });
}

module.exports = {
  envValue,
  getById,
  insertRow,
  nowIso,
  requireUser,
  selectMany,
  selectOne,
  supabaseRequest,
  updateRows
};
