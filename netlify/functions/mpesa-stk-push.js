/**
 * MNUC Market - M-Pesa Daraja STK Push
 * /.netlify/functions/mpesa-stk-push
 */

const fetch = require('node-fetch');
const {
  envValue,
  getById,
  insertRow,
  nowIso,
  requireUser
} = require('./supabase-server');

function json(code, body) {
  return { statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

async function expectedPayment({ paymentType, listingId, uid }) {
  if (paymentType === 'listing_fee') return { amount: 50, listingId };
  if (paymentType === 'promotion') return { amount: 200, listingId };
  if (paymentType === 'premium') return { amount: 200, listingId: null, profileId: uid };
  if (paymentType === 'banner') return { amount: 500, listingId: null };

  const listing = await getById('listings', String(listingId || ''));
  if (!listing) throw Object.assign(new Error('Listing not found.'), { statusCode: 404 });
  if (listing.status && !['active', 'pending'].includes(listing.status)) {
    throw Object.assign(new Error('This listing is not available for payment.'), { statusCode: 400 });
  }
  if (paymentType === 'viewing_deposit' || paymentType === 'deposit') {
    return { amount: 200, listingId, sellerId: listing.seller_id || '' };
  }
  if (paymentType === 'purchase') {
    return { amount: Math.ceil(Number(listing.price || 0)), listingId };
  }
  throw Object.assign(new Error('Unsupported payment type.'), { statusCode: 400 });
}

function dbPaymentType(paymentType) {
  if (paymentType === 'promotion') return 'promotion';
  if (paymentType === 'banner') return 'banner';
  if (paymentType === 'paper_download') return 'paper_download';
  return 'listing_fee';
}

function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('254')) return d;
  if (d.startsWith('0')) return '254' + d.slice(1);
  if (d.length === 9) return '254' + d;
  return d;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204 };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  const consumerKey = envValue('MPESA_CONSUMER_KEY');
  const consumerSecret = envValue('MPESA_CONSUMER_SECRET');
  const shortcode = envValue('MPESA_SHORTCODE', '174379');
  const passkey = envValue('MPESA_PASSKEY');
  const callbackUrl = envValue('MPESA_CALLBACK_URL', 'https://mnuc-marketplacee.netlify.app/.netlify/functions/mpesa-callback');
  const isProd = envValue('MPESA_ENV') === 'production';
  const base = isProd ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

  if (!consumerKey || !consumerSecret || !passkey) {
    return json(503, {
      error: 'M-Pesa Daraja credentials are not configured on this server.',
      missing: ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_PASSKEY'].filter(k => !envValue(k)),
      hint: 'Add the env vars to Netlify site settings, then redeploy.',
      code: 'MPESA_NOT_CONFIGURED'
    });
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); }
  catch { return json(400, { error: 'Invalid JSON body' }); }

  let user;
  try { user = await requireUser(event); }
  catch (error) { return json(error.statusCode || 401, { error: error.message }); }

  const { phone, amount, listingId, paymentType = 'listing_fee' } = body;
  if (!phone) return json(400, { error: 'phone is required' });
  if (!listingId && !['premium', 'banner'].includes(paymentType)) return json(400, { error: 'listingId is required' });

  const formattedPhone = formatPhone(phone);
  if (!/^254[71]\d{8}$/.test(formattedPhone)) {
    return json(400, { error: `Invalid phone number: ${formattedPhone}. Use format 07XXXXXXXX or 01XXXXXXXX` });
  }

  let payment;
  try { payment = await expectedPayment({ paymentType, listingId, uid: user.id, requestedAmount: amount }); }
  catch (error) { return json(error.statusCode || 400, { error: error.message }); }

  const parsedAmount = Math.ceil(Number(payment.amount));
  if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
    return json(400, { error: 'Amount must be a positive number (min KES 1)' });
  }

  try {
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenRes = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` }
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error('[STK] OAuth failed:', tokenData);
      return json(502, { error: tokenData.errorMessage || tokenData.error_description || 'Daraja OAuth failed' });
    }

    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
    const descMap = {
      listing_fee: 'Listing Fee',
      promotion: 'Promo Boost',
      premium: 'Premium',
      banner: 'Banner Ad',
      deposit: 'Viewing Deposit',
      viewing_deposit: 'Viewing Deposit',
      purchase: 'Marketplace Purchase'
    };

    const stkRes = await fetch(`${base}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenData.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: parsedAmount,
        PartyA: formattedPhone,
        PartyB: shortcode,
        PhoneNumber: formattedPhone,
        CallBackURL: callbackUrl,
        AccountReference: `MNUC-${String(payment.listingId || payment.profileId || 'PAY').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()}`,
        TransactionDesc: descMap[paymentType] || 'MNUC Market'
      })
    });
    const stkData = await stkRes.json();

    if (stkData.ResponseCode !== '0') {
      console.error('[STK] Daraja error:', stkData);
      return json(400, { error: stkData.errorMessage || stkData.ResponseDescription || 'STK Push failed', darajaCode: stkData.ResponseCode });
    }

    try {
      await insertRow('payments', {
        user_id: user.id,
        listing_id: payment.listingId || null,
        amount: parsedAmount,
        type: dbPaymentType(paymentType),
        phone: formattedPhone,
        status: 'pending',
        metadata: {
          payment_type: paymentType,
          checkout_request_id: stkData.CheckoutRequestID,
          merchant_request_id: stkData.MerchantRequestID || '',
          currency: 'KES',
          method: 'mpesa',
          seller_id: payment.sellerId || null,
          user_email: user.email || '',
          created_at: nowIso()
        }
      });
    } catch (dbErr) {
      console.warn('[STK] Supabase pending payment write failed:', dbErr.message);
    }

    console.log(`[STK][${isProd ? 'PROD' : 'SANDBOX'}] Sent to ${formattedPhone}, KES ${parsedAmount}, CheckoutID: ${stkData.CheckoutRequestID}`);
    return json(200, {
      ok: true,
      checkoutRequestId: stkData.CheckoutRequestID,
      merchantRequestId: stkData.MerchantRequestID,
      ticketId: null,
      message: `M-Pesa prompt sent to ${formattedPhone}. Enter your PIN to complete.`
    });
  } catch (err) {
    console.error('[STK] Unhandled error:', err.message);
    return json(err.statusCode || 500, { error: err.message });
  }
};
