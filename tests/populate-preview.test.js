const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { runPopulate } = require('../scripts/populate_listings.js');

async function run() {
  const tmp = path.join(os.tmpdir(), `mnuc-populate-${Date.now()}.json`);
  let wrote = false;
  const report = await runPopulate({
    place: 'Mama Ngina University',
    radius: 5000,
    categories: ['food'],
    limit: 2,
    preview: true,
    apply: false,
    out: tmp,
    coords: { lat: -1.0436, lng: 37.0834, address: 'Mama Ngina University', source: 'test' }
  }, {
    writeListings: async () => { wrote = true; }
  });

  assert.equal(wrote, false);
  assert.equal(report.count, 2);
  await fs.unlink(tmp).catch(() => {});
}

module.exports = { run };
