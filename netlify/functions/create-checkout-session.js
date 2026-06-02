const Stripe = require('stripe');
const {
  envValue,
  getById,
  insertRow,
  nowIso,
  requireUser
} = require('./supabase-server');

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  };
}

function toStripeMinorUnits(amount, currency = 'KES') {
  const zeroDecimal = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
  const upper = currency.toUpperCase();
  return zeroDecimal.has(upper) ? Math.round(Number(amount)) : Math.round(Number(amount) * 100);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  const secret = envValue('STRIPE_SECRET_KEY');
  if (!secret) return json(500, { error: 'STRIPE_SECRET_KEY is not configured. Use a Stripe test key for sandbox checkout.' });

  try {
    let user;
    try { user = await requireUser(event); }
    catch (error) { return json(error.statusCode || 401, { error: error.message }); }

    const payload = JSON.parse(event.body || '{}');
    const { listingId, paymentType = 'purchase' } = payload;
    const currency = 'KES';

    if (!listingId) return json(400, { error: 'listingId is required.' });

    const listing = await getById('listings', String(listingId));
    if (!listing) return json(404, { error: 'Listing not found.' });
    if (listing.status && !['active', 'pending'].includes(listing.status)) {
      return json(400, { error: 'This listing is not available for checkout.' });
    }
    const amount = paymentType === 'promotion' ? 200 : Number(listing.price || 0);
    if (!Number.isFinite(amount) || amount <= 0) return json(400, { error: 'Invalid listing amount.' });

    const stripe = Stripe(secret);
    const origin = event.headers.origin || process.env.URL || 'http://localhost:8888';
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: currency.toLowerCase(),
          unit_amount: toStripeMinorUnits(amount, currency),
          product_data: {
            name: paymentType === 'promotion' ? 'MNUC Market listing promotion' : 'MNUC Market listing purchase',
            metadata: { listingId, paymentType }
          }
        }
      }],
      metadata: { listingId, buyerId: user.id, paymentType, sandbox: 'true' },
      success_url: `${origin}/listing.html?id=${encodeURIComponent(listingId)}&payment=success`,
      cancel_url: `${origin}/listing.html?id=${encodeURIComponent(listingId)}&payment=cancelled`
    });

    try {
      await insertRow('payments', {
        listing_id: listingId,
        user_id: user.id,
        amount,
        type: paymentType === 'promotion' ? 'promotion' : 'listing_fee',
        status: 'pending',
        metadata: {
          currency,
          method: 'stripe',
          payment_type: paymentType,
          stripe_session_id: session.id,
          sandbox: true,
          user_email: user.email || '',
          created_at: nowIso()
        }
      });
    } catch (dbError) {
      console.warn('Checkout created, but Supabase payment record failed:', dbError.message);
    }

    return json(200, { url: session.url, sessionId: session.id });
  } catch (error) {
    return json(error.statusCode || 500, { error: error.message });
  }
};
