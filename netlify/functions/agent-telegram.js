// netlify/functions/agent-telegram.js
// Two-way Telegram bot for MNUC Market agent control.
const { envValue } = require('./env-utils');
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  callLLMWithFallback,
  formatEATTime
} = require('./agent-utils');


const BOT_TOKEN = envValue('TELEGRAM_BOT_TOKEN');
const ALLOWED_CHAT_ID = parseInt(envValue('TELEGRAM_CHAT_ID'), 10);

/*
 * MNUC Agent glyph system.
 * A single, cohesive set of distinctive Unicode glyphs used across every
 * Telegram reply. Avoid generic emoji; each glyph is semantically tied to
 * its role so the bot's output reads like a branded terminal, not a chat.
 */
const ICONS = Object.freeze({
  status:      '◈',  // overview / dashboard
  active:      '◆',  // live / approved
  flagged:     '⚑',  // awaiting review
  suspended:   '⊘',  // revoked
  banned:      '⊗',  // expelled
  users:        '⬡',  // population / accounts
  highStrike:  '▲',  // elevated risk
  papers:      '▤',  // document queue
  reports:     '▣',  // incident report
  listing:     '⬢',  // a unit of inventory
  agent:       '⌬',  // AI core
  approve:     '⊕',  // grant
  suspend:     '⊖',  // revoke
  ban:         '⊗',  // exile
  logs:        '☰',  // stream
  help:        '◆',  // menu
  error:       '✕',  // failure
  ok:           '✓',  // success
  warn:        '▲',  // caution
  critical:    '⩕',  // severe
  info:        '›',  // informational
  unknown:     '⌁',  // unrecognized input
  bullet:      '▸'   // list marker
});

// Sends a Telegram message back to the admin
async function sendTelegram(text) {
  const token = envValue('TELEGRAM_BOT_TOKEN');
  const chatId = envValue('TELEGRAM_CHAT_ID');
  if (!token || !chatId) {
    console.error('sendTelegram error: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing.');
    return { ok: false, error: 'Missing configuration' };
  }
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  let res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: parseInt(chatId, 10),
      text: text,
      parse_mode: 'Markdown'
    })
  });
  let data = await res.json();
  if (!data.ok) {
    console.warn('sendTelegram Markdown failed:', data.description, '- retrying plain text');
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: parseInt(chatId, 10),
        text: text
      })
    });
    data = await res.json();
  }
  console.log('sendTelegram result:', JSON.stringify(data));
  return data;
}

// /status — live platform summary
async function handleStatus(supabase) {
  const [listings, users, papers, reports] = await Promise.all([
    supabase.from('listings').select('id, status', { count: 'exact' }),
    supabase.from('profiles').select('id, is_banned, strike_count', { count: 'exact' }),
    supabase.from('exam_papers').select('id, is_approved', { count: 'exact' }),
    supabase.from('reports').select('id, status', { count: 'exact' }).eq('status', 'open')
  ]);

  const activeListings   = listings.data?.filter(l => l.status === 'active').length    || 0;
  const flaggedListings  = listings.data?.filter(l => l.status === 'flagged').length   || 0;
  const suspendedListings= listings.data?.filter(l => l.status === 'suspended').length|| 0;
  const bannedUsers      = users.data?.filter(u => u.is_banned).length                 || 0;
  const highStrike       = users.data?.filter(u => u.strike_count >= 3 && !u.is_banned).length || 0;
  const pendingPapers    = papers.data?.filter(p => !p.is_approved).length             || 0;
  const openReports      = reports.count || 0;

  return `*${ICONS.status} MNUC Platform Status*\n` +
    `_${formatEATTime(new Date())}_\n\n` +
    `*Listings*\n` +
    `${ICONS.active}     Active: ${activeListings}\n` +
    `${ICONS.flagged}     Flagged: ${flaggedListings}\n` +
    `${ICONS.suspended}     Suspended: ${suspendedListings}\n\n` +
    `*Users*\n` +
    `${ICONS.users}     Total: ${users.data?.length || 0}\n` +
    `${ICONS.banned}     Banned: ${bannedUsers}\n` +
    `${ICONS.highStrike}     High strikes: ${highStrike}\n\n` +
    `*Exam Papers*\n` +
    `${ICONS.papers}     Pending approval: ${pendingPapers}\n\n` +
    `*Reports*\n` +
    `${ICONS.reports}     Open: ${openReports}`;
}

// /describe <id> — AI description of a listing
async function handleDescribe(supabase, listingId) {
  if (!listingId) return `${ICONS.error} Usage: /describe <listing_id>`;

  const { data: listing, error } = await supabase
    .from('listings')
    .select('id, title, description, price, category, status, images, seller_phone, created_at')
    .eq('id', listingId)
    .single();

  if (error || !listing) return `${ICONS.error} Listing ${listingId} not found.`;

  const systemPrompt = `You are the MNUC Market agent. Analyze this listing and give a brief report: is it legitimate? Any red flags? Be concise, max 150 words.`;
  const userContent = `Title: ${listing.title}\nCategory: ${listing.category}\nPrice: KES ${listing.price}\nDescription: ${listing.description}\nStatus: ${listing.status}`;

  const analysis = await callLLMWithFallback('fraud', systemPrompt, userContent);

  return `*${ICONS.listing} Listing: ${listing.title}*\n` +
    `ID: \`${listing.id}\`\n` +
    `Category: ${listing.category}\n` +
    `Price: KES ${listing.price}\n` +
    `Status: ${listing.status}\n` +
    `Phone: ${listing.seller_phone || 'N/A'}\n\n` +
    `*${ICONS.agent} Agent Analysis*\n${analysis || 'Could not analyze.'}`;
}

// /suspend <listing_id> — suspend a listing
async function handleSuspend(supabase, listingId) {
  if (!listingId) return `${ICONS.error} Usage: /suspend <listing_id>`;

  const { error } = await supabase
    .from('listings')
    .update({ status: 'suspended' })
    .eq('id', listingId);

  if (error) return `${ICONS.error} Failed to suspend listing ${listingId}: ${error.message}`;

  await logAction(supabase, generateRunId(), 'TELEGRAM', 'MANUAL_SUSPEND', 'listings', listingId, 'Suspended via Telegram command', 'suspended', 'warning', null);
  return `${ICONS.suspend} Listing \`${listingId}\` has been *suspended*.`;
}

// /approve <listing_id> — approve a listing
async function handleApprove(supabase, listingId) {
  if (!listingId) return `${ICONS.error} Usage: /approve <listing_id>`;

  const { error } = await supabase
    .from('listings')
    .update({ status: 'active' })
    .eq('id', listingId);

  if (error) return `${ICONS.error} Failed to approve listing ${listingId}: ${error.message}`;

  await logAction(supabase, generateRunId(), 'TELEGRAM', 'MANUAL_APPROVE', 'listings', listingId, 'Approved via Telegram command', 'active', 'info', null);
  return `${ICONS.approve} Listing \`${listingId}\` has been *approved* and set to active.`;
}

// /ban <user_id> — ban a user
async function handleBan(supabase, userId) {
  if (!userId) return `${ICONS.error} Usage: /ban <user_id>`;

  const { error } = await supabase
    .from('profiles')
    .update({ is_banned: true })
    .eq('id', userId);

  if (error) return `${ICONS.error} Failed to ban user ${userId}: ${error.message}`;

  await logAction(supabase, generateRunId(), 'TELEGRAM', 'MANUAL_BAN', 'profiles', userId, 'Banned via Telegram command', 'banned', 'warning', null);
  return `${ICONS.ban} User \`${userId}\` has been *banned*.`;
}

// /reports — list open reports
async function handleReports(supabase) {
  const { data: reports, error } = await supabase
    .from('reports')
    .select('id, reason, status, created_at, listing_id, reporter_id')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) return `${ICONS.error} Failed to fetch reports: ${error.message}`;
  if (!reports || reports.length === 0) return `${ICONS.ok} No open reports. Platform is clean.`;

  let msg = `*${ICONS.reports} Open Reports (${reports.length})*\n\n`;
  for (const r of reports) {
    msg += `${ICONS.bullet} ID: \`${r.id}\`\n  Reason: ${r.reason}\n  Listing: \`${r.listing_id || 'N/A'}\`\n\n`;
  }
  return msg;
}

// /flagged — list flagged listings
async function handleFlagged(supabase) {
  const { data: listings, error } = await supabase
    .from('listings')
    .select('id, title, price, category, created_at')
    .eq('status', 'flagged')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) return `${ICONS.error} Failed to fetch flagged listings: ${error.message}`;
  if (!listings || listings.length === 0) return `${ICONS.ok} No flagged listings right now.`;

  let msg = `*${ICONS.flagged} Flagged Listings (${listings.length})*\n\n`;
  for (const l of listings) {
    msg += `${ICONS.bullet} \`${l.id}\` — ${l.title}\n  KES ${l.price} | ${l.category}\n\n`;
  }
  msg += `Use /describe <id> for AI analysis or /suspend <id> to act.`;
  return msg;
}

// /logs — recent agent activity
async function handleLogs(supabase) {
  const { data: logs, error } = await supabase
    .from('agent_logs')
    .select('action_type, outcome, severity, created_at')
    .order('created_at', { ascending: false })
    .limit(8);

  if (error) return `${ICONS.error} Failed to fetch logs: ${error.message}`;
  if (!logs || logs.length === 0) return 'No recent agent activity.';

  let msg = `*${ICONS.logs} Recent Agent Activity*\n\n`;
  for (const l of logs) {
    const glyph = l.severity === 'warning'  ? ICONS.warn
                : l.severity === 'critical' ? ICONS.critical
                : ICONS.ok;
    msg += `${glyph} ${l.action_type}\n  ${ICONS.info} ${l.outcome}\n\n`;
  }
  return msg;
}

// /help — list commands
function handleHelp() {
  return `*${ICONS.help} MNUC Agent Commands*\n\n` +
    `${ICONS.status}    /status — Platform summary\n` +
    `${ICONS.flagged}    /flagged — List flagged listings\n` +
    `${ICONS.reports}    /reports — Open reports\n` +
    `${ICONS.agent}    /describe [id] — AI analysis of a listing\n` +
    `${ICONS.approve}    /approve [id] — Approve a listing\n` +
    `${ICONS.suspend}    /suspend [id] — Suspend a listing\n` +
    `${ICONS.ban}    /ban [user_id] — Ban a user\n` +
    `${ICONS.logs}    /logs — Recent agent activity\n` +
    `${ICONS.help}    /help — Show this menu`;
}

// Main Netlify handler
exports.handler = async (event) => {
  try {
    // Only accept POST from Telegram
    if (event.httpMethod !== 'POST') {
      return { statusCode: 200, body: 'OK' };
    }

    const body = JSON.parse(event.body || '{}');
    const message = body?.message || body?.edited_message;

    if (!message) return { statusCode: 200, body: 'OK' };

    // Security — only respond to your chat ID
    const expectedChatId = envValue('TELEGRAM_CHAT_ID');
    const incomingChatId = String(message.chat?.id || '');
    if (!expectedChatId || incomingChatId !== expectedChatId) {
      console.warn('Unauthorized attempt from:', incomingChatId, 'expected:', expectedChatId);
      return { statusCode: 200, body: 'OK' };
    }

    const text = (message.text || '').trim();
    if (!text) return { statusCode: 200, body: 'OK' };

    const parts = text.split(/\s+/);
    let command = parts[0].toLowerCase().split('@')[0];
    if (!command.startsWith('/')) {
      command = '/' + command;
    }
    const arg = parts[1] || null;

    const supabase = createSupabaseClient();
    let reply = '';

    switch (command) {
      case '/start':
      case '/help':
        reply = handleHelp();
        break;
      case '/status':
        reply = await handleStatus(supabase);
        break;
      case '/describe':
        reply = await handleDescribe(supabase, arg);
        break;
      case '/suspend':
        reply = await handleSuspend(supabase, arg);
        break;
      case '/approve':
        reply = await handleApprove(supabase, arg);
        break;
      case '/ban':
        reply = await handleBan(supabase, arg);
        break;
      case '/reports':
        reply = await handleReports(supabase);
        break;
      case '/flagged':
        reply = await handleFlagged(supabase);
        break;
      case '/logs':
        reply = await handleLogs(supabase);
        break;
      default:
        reply = `${ICONS.unknown} Unknown command: ${command}. Type /help to see all commands.`;
    }

    await sendTelegram(reply);
    return { statusCode: 200, body: 'OK' };

  } catch (err) {
    console.error('Telegram handler error:', err);
    return { statusCode: 200, body: 'OK' };
  }
};