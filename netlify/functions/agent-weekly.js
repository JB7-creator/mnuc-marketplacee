// netlify/functions/agent-weekly.js
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  sendWhatsApp,
  sendOnce,
  callLLMWithFallback,
  formatEATTime
} = require('./agent-utils');

exports.handler = async (event) => {
  let supabase, runId;
  let weekStart, weekEnd;
  let reportId = null;
  let sellersUpgraded = 0, sellersDowngraded = 0;
  let reportJSON = {};
  
  let new_users = null, new_listings = null, total_views = null;
  let total_whatsapp_clicks = null, conversion_rate = null;
  let vault_papers_approved = null, vault_downloads = null;
  let new_reports = null, tickets_opened = null, tickets_resolved = null;
  let agent_actions = {}, top_searches = [], notification_clicks = 0;

  // STEP 1: Initialize
  try {
    supabase = createSupabaseClient();
    runId = generateRunId();
    
    // Compute weekStart and weekEnd in EAT
    const now = new Date();
    const eatOffset = 3 * 60 * 60 * 1000; // EAT is UTC+3
    const nowEat = new Date(now.getTime() + eatOffset);
    
    // weekEnd: this Sunday 20:00 EAT
    const endEat = new Date(nowEat);
    endEat.setUTCHours(20, 0, 0, 0);
    weekEnd = new Date(endEat.getTime() - eatOffset).toISOString();
    
    // weekStart: last Monday 00:00 EAT (Sunday minus 6 days)
    const startEat = new Date(nowEat);
    startEat.setUTCDate(startEat.getUTCDate() - 6);
    startEat.setUTCHours(0, 0, 0, 0);
    weekStart = new Date(startEat.getTime() - eatOffset).toISOString();
    
    await logAction(supabase, runId, 'WEEKLY', 'WEEKLY_START', 'agent_logs', runId, 'Scheduled weekly run initiated', 'started', 'info');
  } catch (err) {
    console.error('Initialization failed. Aborting run.', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Initialization failed' }) };
  }

  // STEP 2: Pull all week stats
  try {
    const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    new_users = count;
  } catch (err) { console.error('Stat (new_users) failed:', err); }

  try {
    const { count, error } = await supabase.from('listings').select('id', { count: 'exact', head: true }).gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    new_listings = count;
  } catch (err) { console.error('Stat (new_listings) failed:', err); }

  try {
    const { data, error } = await supabase.from('listings').select('category').gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    const listings_by_category = data.reduce((acc, curr) => {
      acc[curr.category] = (acc[curr.category] || 0) + 1;
      return acc;
    }, {});
    reportJSON.listings_by_category = listings_by_category;
  } catch (err) { console.error('Stat (listings_by_category) failed:', err); }

  try {
    const { data, error } = await supabase.from('listings').select('status').gte('updated_at', weekStart).lte('updated_at', weekEnd);
    if (error) throw error;
    const listings_by_status = data.reduce((acc, curr) => {
      acc[curr.status] = (acc[curr.status] || 0) + 1;
      return acc;
    }, {});
    reportJSON.listings_by_status = listings_by_status;
  } catch (err) { console.error('Stat (listings_by_status) failed:', err); }

  try {
    const { data, error } = await supabase.from('listings').select('views, contact_clicks').eq('status', 'active');
    if (error) throw error;
    total_views = data.reduce((sum, row) => sum + (row.views || 0), 0);
    total_whatsapp_clicks = data.reduce((sum, row) => sum + (row.contact_clicks || 0), 0);
  } catch (err) { console.error('Stat (total_views/clicks) failed:', err); }

  try {
    const { count: activeCount, error: acErr } = await supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'active');
    const { count: activeWithClicksCount, error: awcErr } = await supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'active').gt('contact_clicks', 0);
    
    if (acErr) throw acErr;
    if (awcErr) throw awcErr;
    
    if (activeCount > 0) {
      conversion_rate = ((activeWithClicksCount / activeCount) * 100).toFixed(1) + '%';
    } else {
      conversion_rate = '0.0%';
    }
  } catch (err) { console.error('Stat (conversion_rate) failed:', err); }

  try {
    const { count, error } = await supabase.from('exam_papers').select('id', { count: 'exact', head: true }).eq('is_approved', true).gte('updated_at', weekStart).lte('updated_at', weekEnd);
    if (error) throw error;
    vault_papers_approved = count;
  } catch (err) { console.error('Stat (vault_papers_approved) failed:', err); }

  try {
    const { data, error } = await supabase.from('exam_papers').select('download_count').gte('updated_at', weekStart).lte('updated_at', weekEnd);
    if (error) throw error;
    vault_downloads = data.reduce((sum, row) => sum + (row.download_count || 0), 0);
  } catch (err) { console.error('Stat (vault_downloads) failed:', err); }

  try {
    const { count, error } = await supabase.from('reports').select('id', { count: 'exact', head: true }).gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    new_reports = count;
  } catch (err) { console.error('Stat (new_reports) failed:', err); }

  try {
    const { count, error } = await supabase.from('support_tickets').select('id', { count: 'exact', head: true }).gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    tickets_opened = count;
  } catch (err) { console.error('Stat (tickets_opened) failed:', err); }

  try {
    const { count, error } = await supabase.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'resolved').gte('updated_at', weekStart).lte('updated_at', weekEnd);
    if (error) throw error;
    tickets_resolved = count;
  } catch (err) { console.error('Stat (tickets_resolved) failed:', err); }

  try {
    const { data, error } = await supabase.from('agent_logs').select('action_type').gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    agent_actions = data.reduce((acc, curr) => {
      acc[curr.action_type] = (acc[curr.action_type] || 0) + 1;
      return acc;
    }, {});
  } catch (err) { console.error('Stat (agent_actions) failed:', err); }

  try {
    const { data, error } = await supabase.from('search_events').select('query').gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    const searchCounts = data.reduce((acc, curr) => {
      acc[curr.query] = (acc[curr.query] || 0) + 1;
      return acc;
    }, {});
    top_searches = Object.entries(searchCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([query, count]) => ({ query, count }));
  } catch (err) { 
    console.error('Stat (top_searches) failed:', err); 
    top_searches = [];
  }

  try {
    const { count, error } = await supabase.from('link_clicks').select('id', { count: 'exact', head: true }).gte('created_at', weekStart).lte('created_at', weekEnd);
    if (error) throw error;
    notification_clicks = count;
  } catch (err) { 
    console.error('Stat (notification_clicks) failed:', err); 
    notification_clicks = 0;
  }

  // STEP 3: Seller tier upgrades and downgrades
  // Upgrades
  try {
    const twentyOneDaysAgo = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString();
    const { data: upgradeCandidates, error: ucErr } = await supabase
      .from('profiles')
      .select('id')
      .eq('is_verified', false)
      .gte('listing_count', 3)
      .eq('strike_count', 0)
      .lt('created_at', twentyOneDaysAgo);
      
    if (ucErr) throw ucErr;
    
    for (const p of upgradeCandidates) {
      try {
        const { data: userListings, error: lErr } = await supabase.from('listings').select('contact_clicks').eq('user_id', p.id);
        if (lErr) throw lErr;
        
        const sumClicks = userListings.reduce((sum, l) => sum + (l.contact_clicks || 0), 0);
        
        if (sumClicks >= 15) {
          await supabase.from('profiles').update({ is_verified: true }).eq('id', p.id);
          await sendOnce(supabase, 'SELLER_TIER_UPGRADE', p.id, {
            user_id: p.id,
            type: 'system',
            title: 'You are now a Trusted Seller',
            body: 'Congratulations! You have earned Trusted Seller status on MNUC Market based on your listing activity and clean record.',
            link: '/dashboard.html'
          });
          await logAction(supabase, runId, 'WEEKLY', 'SELLER_TIER_UPGRADE', 'profiles', p.id, 'Met criteria for trusted seller', 'upgraded', 'info');
          sellersUpgraded++;
        }
      } catch (err) { console.error(`Upgrade failed for ${p.id}:`, err); }
    }
  } catch (err) { console.error('Step 3 (Upgrades) failed:', err); }

  // Downgrades
  try {
    const { data: verifiedSellers, error: vErr } = await supabase.from('profiles').select('id, strike_count, updated_at').eq('is_verified', true);
    if (vErr) throw vErr;
    
    for (const p of verifiedSellers) {
      try {
        let shouldDowngrade = false;
        
        const { data: userListings, error: lErr } = await supabase.from('listings').select('id').eq('user_id', p.id);
        if (lErr) throw lErr;
        
        const listingIds = userListings.map(l => l.id);
        if (listingIds.length > 0) {
          const { data: confirmedReports, error: rErr } = await supabase.from('reports').select('id').in('listing_id', listingIds).eq('status', 'confirmed').gte('created_at', weekStart).lte('created_at', weekEnd);
          if (rErr) throw rErr;
          if (confirmedReports && confirmedReports.length > 0) shouldDowngrade = true;
        }
        
        const updatedEat = new Date(p.updated_at).getTime();
        if (p.strike_count > 0 && updatedEat >= new Date(weekStart).getTime() && updatedEat <= new Date(weekEnd).getTime()) {
          shouldDowngrade = true;
        }
        
        if (shouldDowngrade) {
          await supabase.from('profiles').update({ is_verified: false }).eq('id', p.id);
          await sendOnce(supabase, 'SELLER_TIER_DOWNGRADE', p.id, {
            user_id: p.id,
            type: 'system',
            title: 'Your Trusted Seller status has been removed',
            body: 'Your Trusted Seller badge has been removed due to a recent report or violation. Contact support to appeal.',
            link: '/support.html'
          });
          await logAction(supabase, runId, 'WEEKLY', 'SELLER_TIER_DOWNGRADE', 'profiles', p.id, 'Confirmed report or strike this week', 'downgraded', 'warning');
          sellersDowngraded++;
        }
      } catch (err) { console.error(`Downgrade check failed for ${p.id}:`, err); }
    }
  } catch (err) { console.error('Step 3 (Downgrades) failed:', err); }

  // STEP 4: Build report JSON
  try {
    reportJSON = {
      ...reportJSON,
      week_start: weekStart,
      week_end: weekEnd,
      new_users,
      new_listings,
      total_views,
      total_whatsapp_clicks,
      conversion_rate,
      vault_papers_approved,
      vault_downloads,
      new_reports,
      tickets_opened,
      tickets_resolved,
      agent_actions,
      top_searches,
      notification_clicks,
      sellersUpgraded,
      sellersDowngraded
    };
  } catch (err) { console.error('Step 4 (Build JSON) failed:', err); }

  // STEP 5: Generate narrative
  let narrativeResult = null;
  try {
    const narrativeSystemPrompt = 'You are a competent operations analyst writing a weekly brief for the founder of MNUC Market, a student marketplace in Kenya. Write in plain English only, short paragraphs, absolutely no bullet points, no markdown symbols, no asterisks, no headers with # symbols. Maximum 600 words total. Cover: platform health this week, one security observation, one growth opportunity citing specific numbers from the data, and one concern if the data shows one. End with one sentence summarizing what the AI agent handled automatically this week.';
    narrativeResult = await callLLMWithFallback('narrative', narrativeSystemPrompt, JSON.stringify(reportJSON));
    if (!narrativeResult) narrativeResult = '[Narrative unavailable — LLM call failed this run]';
  } catch (err) { 
    console.error('Step 5 (Narrative) failed:', err); 
    narrativeResult = '[Narrative unavailable — LLM call failed this run]';
  }

  // STEP 6: Generate growth suggestions
  let growthResult = null;
  try {
    const growthSystemPrompt = 'You are a growth advisor for a student marketplace in Kenya. Based on this week data, write exactly two specific suggestions that would increase daily active students on the platform. Each suggestion must quote at least one specific number from the data provided. Write in plain English, no bullet points, no markdown, two short paragraphs only.';
    growthResult = await callLLMWithFallback('growth', growthSystemPrompt, JSON.stringify(reportJSON));
    if (!growthResult) growthResult = '[Growth suggestions unavailable — LLM call failed this run]';
  } catch (err) { 
    console.error('Step 6 (Growth) failed:', err); 
    growthResult = '[Growth suggestions unavailable — LLM call failed this run]';
  }

  // STEP 7: Store report
  try {
    const { data, error } = await supabase.from('agent_reports').insert({
      week_start: weekStart,
      week_end: weekEnd,
      report_json: reportJSON,
      narrative: narrativeResult + '\n\n' + growthResult,
      whatsapp_sent: false
    }).select('id').single();
    
    if (error) throw error;
    reportId = data.id;
  } catch (err) { console.error('Step 7 (Store report) failed:', err); }

  // STEP 8: Send three WhatsApp messages
  try {
    const third = Math.ceil(narrativeResult.length / 3);
    const part1 = narrativeResult.slice(0, third);
    const part2 = narrativeResult.slice(third, third * 2) + '\n\n' + growthResult;
    
    const nextReportDate = formatEATTime(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    const agentSummary = 'Agent actions this week:\n' +
      'Listings moderated: ' + (agent_actions['LISTING_SCORED'] || 0) + '\n' +
      'Papers approved: ' + (agent_actions['PAPER_AUTO_APPROVED'] || 0) + '\n' +
      'Sellers upgraded: ' + sellersUpgraded + '\n' +
      'Users suspended: ' + (agent_actions['USER_AUTO_SUSPENDED'] || 0) + '\n' +
      'Next report: ' + nextReportDate;
      
    const part3 = agentSummary;
    
    const msg1 = '[MNUC-AGENT / WEEKLY — PART 1 OF 3]\n' + part1;
    const msg2 = '[MNUC-AGENT / WEEKLY — PART 2 OF 3]\n' + part2;
    const msg3 = '[MNUC-AGENT / WEEKLY — PART 3 OF 3]\n' + part3;
    
    await sendWhatsApp(supabase, msg1, 'INFO');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await sendWhatsApp(supabase, msg2, 'INFO');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await sendWhatsApp(supabase, msg3, 'INFO');
    
    if (reportId) {
      await supabase.from('agent_reports').update({ whatsapp_sent: true }).eq('id', reportId);
    }
  } catch (err) { console.error('Step 8 (WhatsApp) failed:', err); }

  // STEP 9: Log WEEKLY_END
  try {
    const expectedNextRun = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await logAction(supabase, runId, 'WEEKLY', 'WEEKLY_END', 'agent_logs', runId, 'Weekly run complete', JSON.stringify({
      new_users, new_listings, sellersUpgraded, sellersDowngraded, reportId
    }), 'info', expectedNextRun);
  } catch (err) { console.error('Step 9 (Log end) failed:', err); }

  return {
    statusCode: 200,
    body: JSON.stringify({ runId, reportId, new_users, new_listings, sellersUpgraded, sellersDowngraded })
  };
};