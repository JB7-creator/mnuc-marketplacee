const fs = require('fs');
const path = require('path');

const swPath = path.join(__dirname, '..', 'sw.js');
const source = fs.readFileSync(swPath, 'utf8');
const stamped = source.replace(/mnuc-market-v(?:__BUILD_TIMESTAMP__|[a-zA-Z0-9_-]+)/, `mnuc-market-v${Date.now()}`);
fs.writeFileSync(swPath, stamped);
console.log('Stamped service worker cache name.');
// CODEX FIX: Busts service-worker cache on each Netlify build.
