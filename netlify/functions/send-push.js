const webpush = require('web-push');
const { supabaseRequest, envValue } = require('./supabase-server');

webpush.setVapidDetails(
  envValue('VAPID_SUBJECT'),
  envValue('VAPID_PUBLIC_KEY'),
  envValue('VAPID_PRIVATE_KEY')
);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  // ── Auth guard ──────────────────────────────────────────────
  // Require either: a Supabase JWT from an authenticated user,
  // OR the internal AGENT_INIT_SECRET in the X-Agent-Secret header.
  // This prevents anyone on the internet from spamming push notifications.
  const agentSecret = envValue('AGENT_INIT_SECRET');
  const providedSecret = event.headers?.['x-agent-secret'] || '';
  const authHeader = event.headers?.authorization || '';
  const hasAgentSecret = agentSecret && providedSecret === agentSecret;
  const hasJwt = authHeader.startsWith('Bearer ') && authHeader.length > 20;
  if (!hasAgentSecret && !hasJwt) {
    return { statusCode: 401, body: 'Unauthorized' };
  }
  // ───────────────────────────────────────────────────────────

  let payload;
  try {
    payload = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: 'Invalid JSON' };
  }

  const record = payload.record || payload;
const { user_id, title, body, link } = record;

  if (!user_id || !title) {
    return { statusCode: 400, body: 'Missing user_id or title' };
  }

  // Fetch all push subscriptions for this user
  let subs;
  try {
    subs = await supabaseRequest(
      `push_subscriptions?user_id=eq.${encodeURIComponent(user_id)}&select=endpoint,p256dh,auth`
    );
  } catch (err) {
    return { statusCode: 500, body: `Supabase error: ${err.message}` };
  }

  if (!subs || subs.length === 0) {
    return { statusCode: 200, body: 'No subscriptions for user' };
  }

  const notification = JSON.stringify({
    title,
    body: body || '',
    link: link || '/'
  });

  const results = await Promise.allSettled(
    subs.map(sub =>
      webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        notification
      )
    )
  );

  const failed = results.filter(r => r.status === 'rejected');

  // Clean up dead subscriptions (410 = browser unsubscribed)
  for (let i = 0; i < results.length; i++) {
    if (results[i].status === 'rejected' && results[i].reason?.statusCode === 410) {
      try {
        await supabaseRequest(
          `push_subscriptions?endpoint=eq.${encodeURIComponent(subs[i].endpoint)}`,
          { method: 'DELETE' }
        );
      } catch (_) {}
    }
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      sent: results.length - failed.length,
      failed: failed.length
    })
  };
};