// netlify/functions/agent-scan.j
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  sendWhatsApp,
  sendOnce,
  isScamPhrase
} = require('./agent-utils');

exports.handler = async (event) => {
  let supabase, runId;
  let approved = 0, flagged = 0, suspended = 0;
  let usersNudged = 0, reportsActioned = 0, usersAutoSuspended = 0;
  
  // STEP 1: Initialize
  try {
    supabase = createSupabaseClient();
    runId = generateRunId();
    await logAction(supabase, runId, 'SCAN', 'SCAN_START', 'agent_logs', runId, 'Scheduled scan initiated', 'started', 'info');
  } catch (err) {
    console.error('Initialization failed. Aborting run.', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Initialization failed' }) };
  }

  // STEP 2: Self-monitoring
  try {
    const { data: lastEndLogs, error: logErr } = await supabase
      .from('agent_logs')
      .select('expected_next_run')
      .eq('action_type', 'SCAN_END')
      .eq('run_type', 'SCAN')
      .order('created_at', { ascending: false })
      .limit(1);
      
    if (!logErr && lastEndLogs && lastEndLogs.length > 0 && lastEndLogs[0].expected_next_run) {
      const expectedTime = new Date(lastEndLogs[0].expected_next_run).getTime();
      if (Date.now() - expectedTime > 30 * 60 * 1000) {
        await sendWhatsApp(supabase, `[MNUC-AGENT / SCAN] CRITICAL: Missed scheduled scan. Last SCAN_END expected_next_run was ${lastEndLogs[0].expected_next_run}. Investigating.`, 'CRITICAL');
      }
    }
  } catch (err) { console.error('Step 2 (Self-monitoring) failed:', err); }

  // STEP 3: Fetch listings to score
  let listingsToScore = [];
  try {
    const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString();
    const sixHalfHoursAgo = new Date(Date.now() - 6.5 * 60 * 60 * 1000).toISOString();
    
    const { data: recentListings, error: lErr } = await supabase
      .from('listings')
      .select('id, title, description, price, status, images, seller_phone, category, updated_at, user_id')
      .gt('updated_at', sevenHoursAgo);
      
    const { data: recentLogs, error: lgErr } = await supabase
      .from('agent_logs')
      .select('target_id')
      .eq('action_type', 'LISTING_SCORED')
      .gt('created_at', sixHalfHoursAgo);
      
    if (lErr) throw lErr;
    if (lgErr) throw lgErr;
    
    const recentlyScoredIds = new Set(recentLogs ? recentLogs.map(r => r.target_id) : []);
    listingsToScore = recentListings.filter(l => !(recentlyScoredIds.has(l.id) && l.status !== 'pending_review'));
  } catch (err) { console.error('Step 3 (Fetch listings) failed:', err); }

  // STEP 4: Score each listing
  try {
    const fraudSystemPrompt = 'You are a fraud detection system for a student marketplace in Kenya. Analyze this listing and return ONLY a JSON object with these exact fields: {"verdict": "approve|flag|suspend", "confidence": 0.0-1.0, "reasons": ["reason1"]}. Only suspend if confidence above 0.85.';
    
    for (const listing of listingsToScore) {
      try {
        let action = 'APPROVE';
        let reason = '';
        let flagCount = 0;
        
        // CHECK A: Scam phrase
        if (isScamPhrase(listing.description)) {
          action = 'SUSPEND';
          reason = 'Scam phrase detected in description';
        }
        
        // CHECK B: Price range
        if (action !== 'SUSPEND' && (listing.price < 50 || listing.price > 80000)) {
          flagCount++;
          reason = 'Price out of acceptable range';
        }
        
        // CHECK C: No images on active listing
        if (action !== 'SUSPEND' && (!listing.images || listing.images.length === 0) && listing.status === 'active') {
          flagCount++;
          reason = 'No images on active listing';
        }
        
        // CHECK D: Alternative phone number
        if (action !== 'SUSPEND' && listing.description) {
          const phoneMatches = listing.description.match(/(07|01|\+254|254)\d{8,9}/g) || [];
          const sellerLast9 = listing.seller_phone ? listing.seller_phone.replace(/\D/g, '').slice(-9) : null;
          
          if (sellerLast9) {
            for (const p of phoneMatches) {
              const matchLast9 = p.replace(/\D/g, '').slice(-9);
              if (matchLast9 !== sellerLast9) {
                action = 'SUSPEND';
                reason = 'Alternative contact number in description';
                break;
              }
            }
          }
        }
        
        // CHECK E: Title length
        if (action !== 'SUSPEND' && listing.title.trim().length < 8) {
          flagCount++;
          reason = 'Title too short';
        }
        
        // CHECK F: Category mismatch
        if (action !== 'SUSPEND') {
          if (listing.category === 'Electronics' && /(hair|braiding|weave|makeup|lipstick)/i.test(listing.description || '')) {
            flagCount++;
            reason = 'Category mismatch';
          }
          if (listing.category === 'Food' && /(phone|laptop|charger|cable|screen)/i.test(listing.description || '')) {
            flagCount++;
            reason = 'Category mismatch';
          }
        }
        
        // LLM Check
if (flagCount >= 3 && action !== 'SUSPEND') {
  action = 'FLAG';
  reason += ' [needs manual review]';
}
        
        // Apply action
        if (action === 'APPROVE') {
          if (listing.status === 'pending_review') {
            await supabase.from('listings').update({ status: 'active' }).eq('id', listing.id);
          }
          approved++;
          await logAction(supabase, runId, 'SCAN', 'LISTING_SCORED', 'listings', listing.id, 'No flags triggered', 'approved', 'info');
        } else if (action === 'FLAG') {
          flagged++;
          await logAction(supabase, runId, 'SCAN', 'LISTING_SCORED', 'listings', listing.id, reason, 'flagged', 'warning');
        } else if (action === 'SUSPEND') {
          await supabase.from('listings').update({ status: 'suspended' }).eq('id', listing.id);
          suspended++;
          await sendOnce(supabase, 'LISTING_SUSPENDED_NOTIF', listing.id, {
            user_id: listing.user_id,
            type: 'system',
            title: 'Your listing has been temporarily suspended',
            body: `Your listing "${listing.title}" was suspended: ${reason}. Contact support if you believe this is an error.`,
            link: '/support.html'
          });
          await logAction(supabase, runId, 'SCAN', 'LISTING_SCORED', 'listings', listing.id, reason, 'suspended', 'warning');
        }
      } catch (err) {
        console.error(`Failed to process listing ${listing.id}:`, err);
      }
    }
  } catch (err) { console.error('Step 4 (Score listings) failed:', err); }

  // STEP 5: New user nudge
  try {
    const nowMinus96h = new Date(Date.now() - 96 * 60 * 60 * 1000).toISOString();
    const nowMinus72h = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    
    const { data: nudges, error: nudgeErr } = await supabase
      .from('profiles')
      .select('id')
      .gte('created_at', nowMinus96h)
      .lte('created_at', nowMinus72h)
      .or('onboarding_done.eq.false,onboarding_done.is.null');
      
    if (nudgeErr) throw nudgeErr;
    
    for (const p of nudges) {
      try {
        const sent = await sendOnce(supabase, 'PROFILE_NUDGE', p.id, {
          user_id: p.id,
          type: 'system',
          title: 'Complete your profile',
          body: 'Add your WhatsApp number and a short bio so buyers and sellers can trust you.',
          link: '/dashboard.html'
        });
        if (sent) usersNudged++;
      } catch (err) { console.error(`Failed to nudge profile ${p.id}:`, err); }
    }
  } catch (err) { console.error('Step 5 (User nudge) failed:', err); }

  // STEP 6: Open reports
  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: reports, error: rErr } = await supabase
      .from('reports')
      .select('id, listing_id')
      .eq('status', 'open')
      .lt('created_at', twoHoursAgo);
      
    if (rErr) throw rErr;
    
    for (const r of reports) {
      try {
        await supabase.from('listings').update({ status: 'under_review' }).eq('id', r.listing_id);
        
        const { data: listing } = await supabase.from('listings').select('user_id').eq('id', r.listing_id).single();
        if (listing) {
          await sendOnce(supabase, 'LISTING_UNDER_REVIEW_NOTIF', r.listing_id, {
            user_id: listing.user_id,
            type: 'system',
            title: 'Your listing is under review',
            body: 'A concern was raised about one of your listings. It will be reviewed shortly.',
            link: '/support.html'
          });
        }
        reportsActioned++;
        await logAction(supabase, runId, 'SCAN', 'REPORT_ACTIONED', 'reports', r.id, 'Listing moved to under_review', 'under_review', 'info');
      } catch (err) { console.error(`Failed to process report ${r.id}:`, err); }
    }
  } catch (err) { console.error('Step 6 (Open reports) failed:', err); }

  // STEP 7: Auto-suspend users
  try {
    const { data: users, error: uErr } = await supabase
      .from('profiles')
      .select('id')
      .gte('strike_count', 3)
      .is('suspended_until', null)
      .eq('is_banned', false);
      
    if (uErr) throw uErr;
    
    const fourteenDays = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    
    for (const u of users) {
      try {
        await supabase.from('profiles').update({ suspended_until: fourteenDays }).eq('id', u.id);
        await sendOnce(supabase, 'USER_AUTO_SUSPENDED', u.id, {
          user_id: u.id,
          type: 'system',
          title: 'Your account has been suspended',
          body: 'Your account has been suspended for 14 days due to repeated violations. Contact support to appeal.',
          link: '/support.html'
        });
        usersAutoSuspended++;
        await logAction(supabase, runId, 'SCAN', 'USER_AUTO_SUSPENDED', 'profiles', u.id, 'Strike count reached', 'suspended', 'warning');
      } catch (err) { console.error(`Failed to suspend user ${u.id}:`, err); }
    }
  } catch (err) { console.error('Step 7 (Auto-suspend) failed:', err); }

  // STEP 8: Flush outbox
  try {
    const { data: outbox, error: oErr } = await supabase
      .from('agent_whatsapp_outbox')
      .select('id, message')
      .eq('status', 'pending')
      .lte('scheduled_for', new Date().toISOString());
      
    if (oErr) throw oErr;
    
    if (outbox && outbox.length > 0) {
      const batchedMessage = outbox.map(o => o.message).join('\n---\n');
      const url = `https://api.callmebot.com/whatsapp.php?phone=${process.env.CALLMEBOT_PHONE}&text=${encodeURIComponent(batchedMessage)}&apikey=${process.env.CALLMEBOT_API_KEY}`;
      
      await fetch(url);
      
      const ids = outbox.map(o => o.id);
      await supabase.from('agent_whatsapp_outbox').update({ status: 'sent' }).in('id', ids);
    }
  } catch (err) { console.error('Step 8 (Flush outbox) failed:', err); }

  // STEP 9: Summary
  try {
    if (suspended > 0 || usersAutoSuspended > 0) {
      await sendWhatsApp(supabase, `[MNUC-AGENT / SCAN] Run complete. Approved: ${approved} | Flagged: ${flagged} | Suspended: ${suspended} | Nudged: ${usersNudged} | Reports: ${reportsActioned} | Users suspended: ${usersAutoSuspended}`, 'WARNING');
    }
  } catch (err) { console.error('Step 9 (Summary) failed:', err); }

  // STEP 10: Keepalive
  try {
    await supabase.from('profiles').select('id').limit(1);
  } catch (err) { /* ignored */ }

  // STEP 11: Log SCAN_END
  try {
    const expectedNextRun = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await logAction(supabase, runId, 'SCAN', 'SCAN_END', 'agent_logs', runId, 'Scan complete', JSON.stringify({ approved, flagged, suspended, usersNudged, reportsActioned, usersAutoSuspended }), 'info', expectedNextRun);
  } catch (err) { console.error('Step 11 (Log end) failed:', err); }

  return {
    statusCode: 200,
    body: JSON.stringify({ runId, approved, flagged, suspended, usersNudged, reportsActioned, usersAutoSuspended })
  };
};