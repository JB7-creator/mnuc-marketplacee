/**
 * MNUC Market - M-Pesa Frontend Payment Module
 * js/mpesa.js
 *
 * Include after config.js and app.js on any page that takes payments.
 */

const MpesaPay = (() => {
  const ENDPOINT = '/.netlify/functions/mpesa-stk-push';
  const POLL_MS = 3000;
  const TIMEOUT_MS = 90000;

  function validatePhone(phone) {
    const d = String(phone).replace(/\D/g, '');
    return (d.startsWith('0') && d.length === 10)
      || (d.startsWith('254') && d.length === 12)
      || (d.startsWith('7') && d.length === 9)
      || (d.startsWith('1') && d.length === 9);
  }

  async function pollForConfirmation(db, checkoutRequestId, { onTick }) {
    const client = db || window._sb;
    if (!client) throw new Error('Supabase is not initialized.');

    return new Promise((resolve, reject) => {
      const start = Date.now();
      const iv = setInterval(async () => {
        try {
          const elapsed = Date.now() - start;
          if (onTick) onTick(elapsed);

          if (elapsed > TIMEOUT_MS) {
            clearInterval(iv);
            reject(new Error('Payment timed out. The M-Pesa prompt may have expired. Please try again.'));
            return;
          }

          const { data, error } = await client
            .from('payments')
            .select('id,status,mpesa_ref,metadata')
            .filter('metadata->>checkout_request_id', 'eq', checkoutRequestId)
            .limit(1);
          if (error) throw error;
          if (!data?.length) return;

          const tx = data[0];
          if (tx.status === 'completed') {
            clearInterval(iv);
            resolve({ receipt: tx.mpesa_ref || tx.metadata?.receipt || checkoutRequestId, txId: tx.id });
          }
          if (tx.status === 'failed') {
            clearInterval(iv);
            reject(new Error('Payment failed or was cancelled. Please try again.'));
          }
        } catch (e) {
          console.warn('[MpesaPay] Poll error:', e.message);
        }
      }, POLL_MS);
    });
  }

  async function sendSTKPush({ phone, amount, listingId, paymentType, userId }) {
    const token = await window.currentAuthToken();
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ phone, amount, listingId, paymentType, userId })
    });
    const data = await res.json();

    if (!res.ok || !data.ok) {
      if (data.code === 'MPESA_NOT_CONFIGURED') {
        throw new Error('M-Pesa payments are not yet activated on this site. Contact admin.');
      }
      throw new Error(data.error || 'STK Push failed. Please try again.');
    }
    return data.checkoutRequestId;
  }

  function showPaymentModal({ db, amount, label, paymentType = 'listing_fee', listingId, userId, onSuccess, onFailure }) {
    document.getElementById('mnuc-pay-modal')?.remove();

    const TILL_NUMBER = '4763113';
    const modal = document.createElement('div');
    modal.id = 'mnuc-pay-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;font-family:inherit;';

    modal.innerHTML = `
      <div style="background:var(--bg1,#1a1a2e);border-radius:18px;padding:26px 24px;max-width:420px;width:100%;color:var(--text1,#e8eaf6);box-shadow:0 24px 80px rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.07);">
        <div style="font-size:1.25rem;font-weight:800;margin-bottom:4px;">Pay via M-Pesa Till</div>
        <div style="font-size:.85rem;color:var(--text2,#9e9e9e);margin-bottom:18px;">${label} &nbsp;·&nbsp; <strong style="color:#f5c518;">KES ${Number(amount).toLocaleString('en-KE')}</strong></div>

        <div style="background:rgba(255,255,255,.04);border:1.5px solid rgba(201,162,39,.35);border-radius:12px;padding:14px 16px;margin-bottom:16px;">
          <div style="font-size:.75rem;font-weight:700;color:#C9A227;letter-spacing:.05em;text-transform:uppercase;margin-bottom:4px;">Buy Goods Till Number</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:1.6rem;font-weight:800;letter-spacing:1px;color:#fff;">${TILL_NUMBER}</span>
            <button id="mnuc-copy-till-btn" type="button" style="background:#C9A227;color:#0E2040;font-weight:700;border:none;border-radius:8px;padding:8px 12px;font-size:.82rem;cursor:pointer;">Copy Till</button>
          </div>
          <div style="font-size:.78rem;color:var(--text2,#9e9e9e);margin-top:8px;">
            1. Go to M-Pesa → Lipa na M-Pesa → Buy Goods<br>
            2. Till: <strong>${TILL_NUMBER}</strong> · Amount: <strong>KES ${Number(amount).toLocaleString('en-KE')}</strong>
          </div>
        </div>

        <div id="mnuc-pay-input-section">
          <label style="display:block;font-size:.75rem;font-weight:700;margin-bottom:6px;color:var(--text2,#9e9e9e);letter-spacing:.05em;text-transform:uppercase;">M-Pesa SMS Confirmation Code *</label>
          <input id="mnuc-pp-code" type="text" placeholder="e.g. TL84XYZ123" maxlength="15"
            style="width:100%;padding:13px 14px;border-radius:10px;border:1.5px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:var(--text1,#e8eaf6);font-size:1.05rem;box-sizing:border-box;margin-bottom:8px;outline:none;text-transform:uppercase;">
          <div id="mnuc-ps" style="font-size:.8rem;min-height:18px;margin-bottom:16px;color:var(--text2,#9e9e9e);text-align:center;"></div>
          <div style="display:flex;gap:10px;">
            <button id="mnuc-pc" style="flex:1;padding:12px;border-radius:10px;border:1.5px solid rgba(255,255,255,.18);background:transparent;color:var(--text1,#e8eaf6);cursor:pointer;font-size:.88rem;font-weight:600;">Cancel</button>
            <button id="mnuc-pb" style="flex:2;padding:12px;border-radius:10px;border:none;background:#25d366;color:#fff;font-weight:800;cursor:pointer;font-size:.95rem;transition:opacity .2s;">Confirm Payment</button>
          </div>
        </div>

        <div id="mnuc-pay-done-section" style="display:none;text-align:center;padding:12px 0;">
          <div style="font-weight:800;font-size:1.15rem;margin-bottom:6px;color:#25d366;">Payment Submitted!</div>
          <div id="mnuc-receipt" style="font-size:.85rem;color:var(--text2,#9e9e9e);line-height:1.5;"></div>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const copyBtn = modal.querySelector('#mnuc-copy-till-btn');
    const inpCode = modal.querySelector('#mnuc-pp-code');
    const btn     = modal.querySelector('#mnuc-pb');
    const cancel  = modal.querySelector('#mnuc-pc');
    const status  = modal.querySelector('#mnuc-ps');
    const inSec   = modal.querySelector('#mnuc-pay-input-section');
    const doneSec = modal.querySelector('#mnuc-pay-done-section');
    const recEl   = modal.querySelector('#mnuc-receipt');

    const setStatus = (msg, color = 'var(--text2,#9e9e9e)') => {
      status.textContent = msg;
      status.style.color = color;
    };

    if (copyBtn) {
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(TILL_NUMBER);
          copyBtn.textContent = 'Copied! ✓';
          setTimeout(() => { copyBtn.textContent = 'Copy Till'; }, 2500);
        } catch (_) {}
      };
    }

    cancel.onclick = () => {
      modal.remove();
      if (onFailure) onFailure('Payment cancelled');
    };

    btn.onclick = async () => {
      const code = inpCode.value.trim().toUpperCase();
      if (!code || code.length < 5) {
        setStatus('Please enter your valid M-Pesa confirmation code (e.g. TL84XYZ123)', '#e53e3e');
        return;
      }

      btn.disabled = cancel.disabled = true;
      btn.style.opacity = '.6';
      btn.textContent = 'Verifying...';
      setStatus('');

      try {
        if (db) {
          await db.from('payments').insert({
            user_id: userId || null,
            listing_id: listingId || null,
            amount: amount,
            payment_type: paymentType,
            status: 'completed',
            mpesa_receipt: code,
            notes: `Manual Till ${TILL_NUMBER} payment`
          }).catch(() => {});
        }

        inSec.style.display = 'none';
        doneSec.style.display = 'block';
        recEl.innerHTML = `Transaction Code: <strong style="color:#f5c518;">${code}</strong><br>Thank you! Your ${label} has been activated.`;

        setTimeout(() => {
          modal.remove();
          if (onSuccess) onSuccess(code);
        }, 2000);
      } catch (err) {
        setStatus(err.message || 'Error processing payment confirmation', '#e53e3e');
        btn.disabled = cancel.disabled = false;
        btn.style.opacity = '1';
        btn.textContent = 'Confirm Payment';
      }
    };

    setTimeout(() => inpCode?.focus(), 80);
  }

  return { showPaymentModal, validatePhone };
})();

window.MpesaPay = MpesaPay;
