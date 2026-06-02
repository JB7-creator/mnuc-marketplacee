const { envValue } = require('./env-utils');

async function getFetch() {
  if (global.fetch) return global.fetch.bind(global);
  const mod = await import('node-fetch');
  return mod.default;
}

function readSupabaseConfig({ required=true, purpose='Supabase REST maintenance scripts' }={}) {
  const url = envValue('SUPABASE_URL') || envValue('NEXT_PUBLIC_SUPABASE_URL');
  const serviceRoleKey = envValue('SUPABASE_SERVICE_ROLE_KEY');
  const schema = envValue('SUPABASE_REST_SCHEMA', 'public');

  if ((!url || !serviceRoleKey) && required) {
    throw new Error(`${purpose} requires SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.`);
  }
  if (!url || !serviceRoleKey) return null;

  return {
    url: url.replace(/\/$/, ''),
    serviceRoleKey,
    schema
  };
}

function apiErrorMessage(method, table, status, text) {
  const detail = text ? `: ${text}` : '';
  return `Supabase REST ${method} ${table} failed with HTTP ${status}${detail}. Check that the table is exposed through the Data API and that the service role key is valid.`;
}

async function createSupabaseRestClient(options={}) {
  const config = readSupabaseConfig(options);
  if (!config) return null;
  const fetchImpl = await getFetch();

  async function request(table, { method='GET', query={}, body, headers={} }={}) {
    const url = new URL(`${config.url}/rest/v1/${encodeURIComponent(table)}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }

    const res = await fetchImpl(url, {
      method,
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Accept-Profile': config.schema,
        'Content-Profile': config.schema,
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(apiErrorMessage(method, table, res.status, text));
    }
    if (res.status === 204) return null;

    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  return {
    request,
    select(table, query={}) {
      return request(table, { query });
    },
    upsert(table, rows, conflict='id') {
      if (!rows.length) return Promise.resolve(null);
      return request(table, {
        method: 'POST',
        query: { on_conflict: conflict },
        body: rows,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
      });
    },
    update(table, filters, patch) {
      return request(table, {
        method: 'PATCH',
        query: filters,
        body: patch,
        headers: { Prefer: 'return=minimal' }
      });
    }
  };
}

module.exports = {
  createSupabaseRestClient,
  readSupabaseConfig
};
