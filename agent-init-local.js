// netlify/functions/agent-init.js
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  sendWhatsApp,
  isScamPhrase
} = require('./netlify/functions/agent-utils');

async function runInit() {
  try {

    const supabase = createSupabaseClient();
    const runId = generateRunId();

    const summary = {
      listings: { total: 0, approved: 0, flagged: 0, suspended: 0 },
      users: { total: 0, needsReview: 0 },
      papers: { total: 0, approved: 0, rejected: 0 },
      reports: { total: 0, open: 0 },
      status: 'CLEAN'
    };

    // STEP 1: Scan all listings
    try {
      const { data: allListings, error: lErr } = await supabase
        .from('listings')
        .select('id, title, description, price, status, images, seller_phone, category, updated_at, user_id');
        
      if (lErr) throw lErr;
      
      if (allListings) {
        summary.listings.total = allListings.length;
        
        for (const listing of allListings) {
          try {
            let flagCount = 0;
            let action = 'APPROVE';
            let reason = '';

            // CHECK A: Scam phrase
            if (isScamPhrase(listing.description)) {
              action = 'SUSPEND';
              reason = 'Scam phrase detected';
            }
            
            // CHECK B: Price range
            if (action !== 'SUSPEND' && (listing.price < 50 || listing.price > 80000)) {
              flagCount++;
            }
            
            // CHECK C: No images on active listing
            if (action !== 'SUSPEND' && (!listing.images || listing.images.length === 0) && listing.status === 'active') {
              flagCount++;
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
                    reason = 'Alternative contact number';
                    break;
                  }
                }
              }
            }
            
            // CHECK E: Title length
            if (action !== 'SUSPEND' && listing.title.trim().length < 8) {
              flagCount++;
            }
            
            // CHECK F: Category mismatch
            if (action !== 'SUSPEND') {
              if (listing.category === 'Electronics' && /(hair|braiding|weave|makeup|lipstick)/i.test(listing.description || '')) {
                flagCount++;
              }
              if (listing.category === 'Food' && /(phone|laptop|charger|cable|screen)/i.test(listing.description || '')) {
                flagCount++;
              }
            }

            // Determine action (NO LLM DURING INIT)
            if (flagCount >= 3 && action !== 'SUSPEND') {
              action = 'FLAG';
            } else if (flagCount > 0 && flagCount < 3 && action !== 'SUSPEND') {
              action = 'FLAG';
            }

            // Update summary and log
            if (action === 'APPROVE') {
              summary.listings.approved++;
            } else if (action === 'FLAG') {
              summary.listings.flagged++;
              summary.status = 'ISSUES FOUND';
            } else if (action === 'SUSPEND') {
              summary.listings.suspended++;
              summary.status = 'ISSUES FOUND';
            }

            await logAction(supabase, runId, 'INIT', 'INIT_LISTING_SCORED', 'listings', listing.id, reason || 'Clean', action, action === 'APPROVE' ? 'info' : 'warning', null);
          } catch (err) {
            console.error(`Failed to process listing ${listing.id} during init:`, err);
          }
        }
      }
    } catch (err) { console.error('Step 1 (Scan listings) failed:', err); }

    // STEP 2: Scan all profiles
    try {
      const { data: allProfiles, error: pErr } = await supabase
        .from('profiles')
        .select('id, strike_count, suspended_until, is_banned');
        
      if (pErr) throw pErr;
      
      if (allProfiles) {
        summary.users.total = allProfiles.length;
        
        for (const profile of allProfiles) {
          try {
            if (profile.strike_count >= 3 && !profile.suspended_until && !profile.is_banned) {
              summary.users.needsReview++;
              summary.status = 'ISSUES FOUND';
              await logAction(supabase, runId, 'INIT', 'INIT_USER_FLAGGED', 'profiles', profile.id, 'strike_count >= 3, not yet suspended', 'needs_review', 'warning', null);
            }
          } catch (err) {
            console.error(`Failed to process profile ${profile.id} during init:`, err);
          }
        }
      }
    } catch (err) { console.error('Step 2 (Scan profiles) failed:', err); }

    // STEP 3: Process exam papers
    try {
      const { data: unapprovedPapers, error: paperErr } = await supabase
        .from('exam_papers')
        .select('id, course_code, title, file_url, uploader_id, created_at')
        .eq('is_approved', false);
        
      if (paperErr) throw paperErr;
      
      if (unapprovedPapers) {
        summary.papers.total = unapprovedPapers.length;
        
        for (const paper of unapprovedPapers) {
          try {
            const flags = [];
            const trimmedCode = (paper.course_code || '').trim();
            
            // CHECK A
            if (!/^[A-Z]{2,5}\s\d{3}$/i.test(trimmedCode)) {
              flags.push('Invalid course code format');
            }
            
            // CHECK B
            if (/(hair|braiding|cooking|makeup|fashion|weave|salon)/i.test(paper.title || '') && /^(ICT|BBA|HBC|BCom|CS|ENG|LAW|EDU|NUR|CIT|BIT)/i.test(trimmedCode)) {
              flags.push('Title mismatch');
            }
            
            // CHECK C
            if (!(paper.file_url && paper.file_url.startsWith('https') && paper.file_url.includes('cloudinary.com'))) {
              flags.push('Invalid file URL');
            }
            
            // CHECK D
            const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            const { count: uploaderCount, error: countErr } = await supabase
              .from('exam_papers')
              .select('id', { count: 'exact', head: true })
              .eq('uploader_id', paper.uploader_id)
              .gt('created_at', twentyFourHoursAgo);
              
            if (countErr) throw countErr;
            if (uploaderCount > 5) {
              flags.push('Unusual upload volume');
            }

            // Apply Decision
            if (flags.length === 0) {
              await supabase.from('exam_papers').update({ is_approved: true }).eq('id', paper.id);
              
              // Fetch profile, increment reputation
              const { data: profile, error: pErr } = await supabase
                .from('profiles')
                .select('reputation_points')
                .eq('id', paper.uploader_id)
                .single();
                
              if (!pErr && profile) {
                const newRep = (profile.reputation_points || 0) + 10;
                await supabase.from('profiles').update({ reputation_points: newRep }).eq('id', paper.uploader_id);
              }
              
              summary.papers.approved++;
              await logAction(supabase, runId, 'INIT', 'INIT_PAPER_APPROVED', 'exam_papers', paper.id, 'All checks passed', 'approved', 'info', null);
            } else {
              summary.papers.rejected++;
              summary.status = 'ISSUES FOUND';
              await logAction(supabase, runId, 'INIT', 'INIT_PAPER_REJECTED', 'exam_papers', paper.id, flags.join(', '), 'rejected', 'warning', null);
            }
          } catch (err) {
            console.error(`Failed to process paper ${paper.id} during init:`, err);
          }
        }
      }
    } catch (err) { console.error('Step 3 (Process papers) failed:', err); }

    // STEP 4: Count open reports
    try {
      const { count: totalCount, error: rtErr } = await supabase.from('reports').select('id', { count: 'exact', head: true });
      if (rtErr) throw rtErr;
      summary.reports.total = totalCount || 0;
      
      const { count: openCount, error: roErr } = await supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open');
      if (roErr) throw roErr;
      summary.reports.open = openCount || 0;
      
      if (summary.reports.open > 0) {
        summary.status = 'ISSUES FOUND';
      }
      
      await logAction(supabase, runId, 'INIT', 'INIT_REPORTS_SCANNED', 'reports', runId, 'Open reports found: ' + summary.reports.open, String(summary.reports.open), summary.reports.open > 0 ? 'warning' : 'info', null);
    } catch (err) { console.error('Step 4 (Count reports) failed:', err); }

    // STEP 5: Build init message
    const initMessage = '[MNUC-AGENT / INIT] Initialization complete.\n' +
      'Scanned ' + summary.listings.total + ' listings: ' + summary.listings.approved + ' approved, ' + summary.listings.flagged + ' flagged, ' + summary.listings.suspended + ' suspended.\n' +
      summary.users.needsReview + ' users need review (strike >= 3).\n' +
      summary.papers.total + ' papers processed: ' + summary.papers.approved + ' approved, ' + summary.papers.rejected + ' rejected.\n' +
      summary.reports.open + ' open reports found.\n' +
      'Platform status: ' + summary.status + '\n' +
      'Agent is standing by.';

    // STEP 6: Send WhatsApp
    try {
      await sendWhatsApp(supabase, initMessage, 'CRITICAL');
    } catch (err) { console.error('Step 6 (Send WhatsApp) failed:', err); }

    // STEP 7: Log INIT_COMPLETE
    try {
      await logAction(supabase, runId, 'INIT', 'INIT_COMPLETE', 'agent_logs', runId, 'Initialization complete', JSON.stringify(summary), 'info', null);
    } catch (err) { console.error('Step 7 (Log end) failed:', err); }

    console.log(JSON.stringify({ runId, summary }, null, 2));
  } catch (err) {
    console.error('Init failed:', err);
  }
}

runInit();