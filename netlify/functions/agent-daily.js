// netlify/functions/agent-daily.js
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  sendWhatsApp,
  sendOnce,
  formatEATTime
} = require('./agent-utils');

exports.handler = async (event) => {
  let supabase, runId;
  let new_users = null, new_listings = null, contact_clicks = null;
  let pending_papers = null, open_tickets = null;
  let topAction = 'none';
  let underperformNotified = 0, staleNotified = 0, expiredCount = 0;
  
  // STEP 1: Initialize
  try {
    supabase = createSupabaseClient();
    runId = generateRunId();
    await logAction(supabase, runId, 'DAILY', 'DAILY_START', 'agent_logs', runId, 'Scheduled daily run initiated', 'started', 'info');
  } catch (err) {
    console.error('Initialization failed. Aborting run.', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Initialization failed' }) };
  }

  // STEP 2: Pull yesterday stats
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  try {
    const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).gt('created_at', twentyFourHoursAgo);
    if (error) throw error;
    new_users = count;
  } catch (err) { console.error('Step 2 (new_users) failed:', err); }

  try {
    const { count, error } = await supabase.from('listings').select('id', { count: 'exact', head: true }).gt('created_at', twentyFourHoursAgo);
    if (error) throw error;
    new_listings = count;
  } catch (err) { console.error('Step 2 (new_listings) failed:', err); }


  try {
    const { data, error } = await supabase.from('listings').select('contact_clicks').eq('status', 'active');
    if (error) throw error;
    contact_clicks = data.reduce((sum, row) => sum + (row.contact_clicks || 0), 0);
  } catch (err) { console.error('Step 2 (contact_clicks) failed:', err); }

  try {
    const { count, error } = await supabase.from('exam_papers').select('id', { count: 'exact', head: true }).eq('is_approved', false);
    if (error) throw error;
    pending_papers = count;
  } catch (err) { console.error('Step 2 (pending_papers) failed:', err); }

  try {
    const { count, error } = await supabase.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'open');
    if (error) throw error;
    open_tickets = count;
  } catch (err) { console.error('Step 2 (open_tickets) failed:', err); }

  try {
    const { data, error } = await supabase.from('agent_logs').select('action_type').gt('created_at', twentyFourHoursAgo);
    if (error) throw error;
    if (data && data.length > 0) {
      const counts = data.reduce((acc, curr) => {
        acc[curr.action_type] = (acc[curr.action_type] || 0) + 1;
        return acc;
      }, {});
      const topEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      if (topEntry) topAction = topEntry[0];
    }
  } catch (err) { console.error('Step 2 (agent_actions_today) failed:', err); }

  // STEP 3: Flush outbox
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
  } catch (err) { console.error('Step 3 (Flush outbox) failed:', err); }

  // STEP 4: Underperforming listings
  try {
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
    const { data: underListings, error: uErr } = await supabase
      .from('listings')
      .select('id, title, views, user_id')
      .eq('status', 'active')
      .lt('created_at', fiveDaysAgo)
      .gt('views', 20)
      .eq('contact_clicks', 0);
      
    if (uErr) throw uErr;
    
    for (const l of underListings) {
      try {
        await sendOnce(supabase, 'UNDERPERFORM_NOTIF', l.id, {
          user_id: l.user_id,
          type: 'system',
          title: 'Your listing is getting views but no contacts',
          body: `Your listing "${l.title}" has been seen ${l.views} times but no buyers have contacted you yet. Try adding more photos, adjusting the price, or improving your description.`,
          link: `/post.html?edit=${l.id}`
        });
        underperformNotified++;
      } catch (err) { console.error(`Failed underperforming notify for ${l.id}:`, err); }
    }
  } catch (err) { console.error('Step 4 (Underperforming) failed:', err); }

  // STEP 5: Stale listings
  try {
    const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
    const { data: staleListings, error: sErr } = await supabase
      .from('listings')
      .select('id, title, user_id, updated_at')
      .eq('status', 'active')
      .lt('created_at', fortyFiveDaysAgo)
      .lt('views', 5);
      
    if (sErr) throw sErr;
    
    for (const l of staleListings) {
      try {
        const { data: existingEvent, error: evErr } = await supabase
          .from('agent_sent_events')
          .select('created_at')
          .eq('event_type', 'STALE_NOTIF')
          .eq('target_id', l.id)
          .limit(1);
          
        if (evErr) throw evErr;
        
        if (!existingEvent || existingEvent.length === 0) {
          await sendOnce(supabase, 'STALE_NOTIF', l.id, {
            user_id: l.user_id,
            type: 'system',
            title: 'Is your listing still available?',
            body: `Your listing "${l.title}" has been up for over 45 days with very few views. Edit it to refresh it, or remove it if already sold.`,
            link: `/post.html?edit=${l.id}`
          });
          staleNotified++;
        } else {
          const eventDate = new Date(existingEvent[0].created_at);
          const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          const listingUpdated = new Date(l.updated_at);
          
          if (eventDate < sevenDaysAgo && listingUpdated <= eventDate) {
            await supabase.from('listings').update({ status: 'expired' }).eq('id', l.id);
            await sendOnce(supabase, 'LISTING_EXPIRED_NOTIF', l.id, {
              user_id: l.user_id,
              type: 'system',
              title: 'Your listing has expired',
              body: `Your listing "${l.title}" was automatically expired after 45+ days of low activity. You can repost it anytime.`,
              link: '/post.html'
            });
            expiredCount++;
          }
        }
      } catch (err) { console.error(`Failed processing stale listing ${l.id}:`, err); }
    }
  } catch (err) { console.error('Step 5 (Stale listings) failed:', err); }

  // STEP 6: Pending papers alert
  try {
    const thirtySixHoursAgo = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
    const { data: pendingPapers, error: pErr } = await supabase
      .from('exam_papers')
      .select('id, course_code, title, created_at, uploader_name')
      .eq('is_approved', false)
      .lt('created_at', thirtySixHoursAgo);
      
    if (pErr) throw pErr;
    
    if (pendingPapers && pendingPapers.length > 0) {
      let message = '[MNUC-AGENT / DAILY] Pending papers needing review:\n';
      for (const p of pendingPapers) {
        message += `Course: ${p.course_code} | Title: ${p.title} | Uploaded: ${formatEATTime(new Date(p.created_at))}\n`;
      }
      await sendWhatsApp(supabase, message.trim(), 'WARNING');
    }
  } catch (err) { console.error('Step 6 (Pending papers) failed:', err); }

  // STEP 7: Open tickets alert
  try {
    const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString();
    const { data: openTickets, error: tErr } = await supabase
      .from('support_tickets')
      .select('id, category, subject')
      .eq('status', 'open')
      .lt('created_at', eightHoursAgo);
      
    if (tErr) throw tErr;
    
    if (openTickets && openTickets.length > 0) {
      let message = '[MNUC-AGENT / DAILY] Open support tickets (>8h):\n';
      for (const t of openTickets) {
        const cat = t.category || t.subject || 'Uncategorized';
        message += `Ticket #${t.id} | ${cat}\n`;
      }
      await sendWhatsApp(supabase, message.trim(), 'WARNING');
    }
  } catch (err) { console.error('Step 7 (Open tickets) failed:', err); }

  // STEP 8: Daily brief WhatsApp
  try {
    const needsAttention = (pending_papers > 0 || open_tickets > 0) ? 'yes' : 'no';
    const message = `[MNUC-AGENT / DAILY] ${formatEATTime(new Date())}\n` +
                    `New users: ${new_users ?? 'err'}\n` +
                    `New listings: ${new_listings ?? 'err'}\n` +
                    `WhatsApp clicks: ${contact_clicks ?? 'err'}\n` +
                    `Open tickets: ${open_tickets ?? 'err'}\n` +
                    `Pending papers: ${pending_papers ?? 'err'}\n` +
                    `Top agent action: ${topAction}\n` +
                    `Needs attention: ${needsAttention}`;
                    
    await sendWhatsApp(supabase, message, 'INFO');
  } catch (err) { console.error('Step 8 (Daily brief) failed:', err); }

  // STEP 9: Log DAILY_END
  try {
    const expectedNextRun = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await logAction(supabase, runId, 'DAILY', 'DAILY_END', 'agent_logs', runId, 'Daily run complete', JSON.stringify({
      new_users, new_listings, contact_clicks, pending_papers, open_tickets, underperformNotified, staleNotified, expiredCount
    }), 'info', expectedNextRun);
  } catch (err) { console.error('Step 9 (Log end) failed:', err); }

  return {
    statusCode: 200,
    body: JSON.stringify({ runId, new_users, new_listings, contact_clicks, pending_papers, open_tickets, underperformNotified, staleNotified, expiredCount })
  };
};