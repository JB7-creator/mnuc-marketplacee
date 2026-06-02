const assert = require('node:assert/strict');
const { listingActionHTML } = require('../js/app.js');

function run() {
  const buyerHtml = listingActionHTML({ id: 'abc', sellerId: 'seller-1' }, { uid: 'buyer-1' });
  assert.match(buyerHtml, />Buy</);
  assert.doesNotMatch(buyerHtml, /Edit Listing/);

  const ownerHtml = listingActionHTML({ id: 'abc', sellerId: 'seller-1' }, { uid: 'seller-1' });
  assert.match(ownerHtml, /Edit Listing/);
  assert.match(ownerHtml, /Promote/);
  assert.doesNotMatch(ownerHtml, />Buy</);
}

module.exports = { run };
