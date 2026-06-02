const { spawnSync } = require('child_process');

const files = [
  'js/app.js',
  'sw.js',
  'scripts/populate_listings.js',
  'scripts/generate-sitemap.js',
  'scripts/enrich_listings_images.js',
  'scripts/seed_campus_pulse.js',
  'scripts/seed_marketplace_ecosystem.js',
  'scripts/format-check.js',
  'scripts/lint.js',
  'scripts/check-inline-modules.js',
  'scripts/env-utils.js',
  'netlify/functions/create-checkout-session.js',
  'netlify/functions/mpesa-stk-push.js'
];

let failed = false;
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (res.status !== 0) failed = true;
}

process.exit(failed ? 1 : 0);
