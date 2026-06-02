/**
 * MNUC Market - M-Pesa Daraja Callback
 * /.netlify/functions/mpesa-callback
 */

const fetch = require('node-fetch');
const {
  envValue,
  nowIso,
  selectOne,
  updateRows
} = require('./supabase-server');

async function verifyDarajaCheckout(checkoutRequestId) {
  const consumerKey = envValue('MPESA_CONSUMER_KEY');
  const consumerSecret = envValue('MPESA_CONSUMER_SECRET');
  const shortcode = envValue('MPESA_SHORTCODE', '174379');
  const passkey = envValue('MPESA_PASSKEY');
  const isProd = envValue('MPESA_ENV') === 'production';
  const base = isProd ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
  if (!consumerKey || !consumerSecret || !passkey || !checkoutRequestId) return false;

  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
  const tokenRes = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) return false;

  const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
  const queryRes = await fetch(`${base}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenData.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId
    })
  });
  const queryData = await queryRes.json();
  return queryRes.ok && String(queryData.ResultCode) === '0';
}

function jsonQueryForCheckout(checkoutRequestId) {
  return `${encodeURIComponent('metadata->>checkout_request_id')}=eq.${encodeURIComponent(checkoutRequestId)}`;
}

exports.handler = async (event) => {
  const darajaOk = {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' })
  };

  if (event.httpMethod !== 'POST') return darajaOk;

  let body;
  try { body = JSON.parse(event.body || '{}'); }
  catch { console.error('[Callback] Bad JSON'); return darajaOk; }

  const result = body?.Body?.stkCallback;
  if (!result) { console.error('[Callback] No stkCallback in body'); return darajaOk; }

  const success = result.ResultCode === 0;
  const checkoutRequestId = result.CheckoutRequestID || '';
  const resultDesc = result.ResultDesc || '';
  const meta = {};

  if (success && result.CallbackMetadata?.Item) {
    result.CallbackMetadata.Item.forEach(item => { meta[item.Name] = item.Value; });
  }

  console.log(`[Callback] ${success ? 'SUCCESS' : 'FAILED'} | ${checkoutRequestId} | ${resultDesc}`);

  try {
    const query = jsonQueryForCheckout(checkoutRequestId);
    const payment = await selectOne('payments', query);
    if (!payment) {
      console.warn('[Callback] Orphaned payment - no matching Supabase payment:', checkoutRequestId, meta.MpesaReceiptNumber);
      return darajaOk;
    }

    const paidAmount = meta.Amount ? Number(meta.Amount) : null;
    const paidPhone = meta.PhoneNumber ? String(meta.PhoneNumber) : null;
    const metadata = {
      ...(payment.metadata || {}),
      callback_result_code: result.ResultCode,
      callback_result_desc: resultDesc,
      callback_received_at: nowIso(),
      merchant_request_id: result.MerchantRequestID || payment.metadata?.merchant_request_id || '',
      raw_callback: body
    };

    if (!success) {
      await updateRows('payments', `id=eq.${encodeURIComponent(payment.id)}`, {
        status: 'failed',
        metadata
      });
      return darajaOk;
    }

    if (payment.status === 'completed') return darajaOk;
    if (paidAmount !== Number(payment.amount || 0)) {
      console.warn('[Callback] Amount mismatch:', { checkoutRequestId, expected: payment.amount, paidAmount });
      return darajaOk;
    }
    if (paidPhone && String(payment.phone || '') !== paidPhone) {
      console.warn('[Callback] Phone mismatch:', { checkoutRequestId, expected: payment.phone, paidPhone });
      return darajaOk;
    }
    const darajaVerified = await verifyDarajaCheckout(checkoutRequestId);
    if (!darajaVerified) {
      console.warn('[Callback] Daraja verification failed; refusing to complete transaction:', checkoutRequestId);
      return darajaOk;
    }

    await updateRows('payments', `id=eq.${encodeURIComponent(payment.id)}`, {
      status: 'completed',
      mpesa_ref: meta.MpesaReceiptNumber || null,
      metadata: {
        ...metadata,
        paid_at: nowIso(),
        receipt: meta.MpesaReceiptNumber || null
      }
    });

    const payType = payment.metadata?.payment_type || payment.type;
    if (payType === 'listing_fee' && payment.listing_id) {
      await updateRows('listings', `id=eq.${encodeURIComponent(payment.listing_id)}`, {
        status: 'active'
      });
    }
    if (payType === 'promotion' && payment.listing_id) {
      await updateRows('listings', `id=eq.${encodeURIComponent(payment.listing_id)}`, {
        is_promoted: true,
        promoted_until: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
      });
    }
  } catch (err) {
    console.error('[Callback] ERROR - payment may not be recorded:', err.message);
    console.error('[Callback] Manual recovery needed:', { checkoutRequestId, meta });
  }

  return darajaOk;
};
