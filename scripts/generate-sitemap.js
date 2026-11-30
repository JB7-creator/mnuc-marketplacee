#!/usr/bin/env node
require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const { envValue } = require('./env-utils');
const { createSupabaseRestClient } = require('./supabase-rest');

const SITE_URL = (envValue('SITE_URL') || 'https://mnucmarketplace.me').replace(/\/$/, '');
const STATIC_PAGES = [
  'index.html',
  'browse.html',
  'vault.html',
  'devguild.html',
  'listing.html',
  'login.html',
  'signup.html',
  'post.html',
  'dashboard.html'
];

function urlEntry(loc, priority='0.7') {
  return [
    '  <url>',
    `    <loc>${loc}</loc>`,
    `    <lastmod>${new Date().toISOString().slice(0,10)}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    `    <priority>${priority}</priority>`,
    '  </url>'
  ].join('\n');
}

async function getListingUrls() {
  const supabase = await createSupabaseRestClient({
    required: false,
    purpose: 'Sitemap listing URL generation'
  });
  if (!supabase) return [];

  const rows = await supabase.select('listings', {
    select: 'id',
    status: 'eq.active',
    limit: 5000
  });
  return rows.map(row => `${SITE_URL}/listing.html?id=${encodeURIComponent(row.id)}`);
}

async function main() {
  const staticUrls = STATIC_PAGES.map(page => `${SITE_URL}/${page === 'index.html' ? '' : page}`);
  const listingUrls = await getListingUrls().catch(error => {
    console.warn(`Skipping Supabase listing URLs: ${error.message}`);
    return [];
  });
  const entries = [
    ...staticUrls.map((url, i) => urlEntry(url, i === 0 ? '1.0' : '0.7')),
    ...listingUrls.map(url => urlEntry(url, '0.8'))
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="https://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
  await fs.writeFile(path.resolve(process.cwd(), 'sitemap.xml'), xml);
  console.log(`Wrote sitemap.xml with ${entries.length} URLs.`);
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { getListingUrls, urlEntry };
