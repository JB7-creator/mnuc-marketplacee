// netlify/functions/agent-vault.js
const {
  createSupabaseClient,
  generateRunId,
  logAction,
  sendWhatsApp,
  sendOnce
} = require('./agent-utils');

exports.handler = async (event) => {
  let supabase, runId;
  let approved = 0, rejected = 0;
  
  // STEP 1: Initialize
  try {
    supabase = createSupabaseClient();
    runId = generateRunId();
    await logAction(supabase, runId, 'VAULT', 'VAULT_START', 'agent_logs', runId, 'Scheduled vault run initiated', 'started', 'info');
  } catch (err) {
    console.error('Initialization failed. Aborting run.', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Initialization failed' }) };
  }

  // STEP 2: Pull unapproved papers
  let unapprovedPapers = [];
  try {
    const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('exam_papers')
      .select('id, course_code, title, file_url, uploader_id, created_at')
      .eq('is_approved', false)
      .gt('created_at', sevenHoursAgo);
      
    if (error) throw error;
    unapprovedPapers = data || [];
  } catch (err) { 
    console.error('Step 2 (Pull papers) failed:', err); 
  }

  // STEP 3: Evaluate each paper
  for (const paper of unapprovedPapers) {
    try {
      const flags = [];
      
      // CHECK A — Course code format
      const trimmedCode = (paper.course_code || '').trim();
      if (!/^[A-Z]{2,5}\s\d{3}$/i.test(trimmedCode)) {
        flags.push('Invalid course code format');
      }
      
      // CHECK B — Title mismatch
      if (/(hair|braiding|cooking|makeup|fashion|weave|salon)/i.test(paper.title || '') && /^(ICT|BBA|HBC|BCom|CS|ENG|LAW|EDU|NUR|CIT|BIT)/i.test(trimmedCode)) {
        flags.push('Title does not match academic course code');
      }
      
      // CHECK C — File URL
      if (!(paper.file_url && paper.file_url.startsWith('https') && paper.file_url.includes('cloudinary.com'))) {
        flags.push('Invalid or missing file URL');
      }
      
      // CHECK D — Uploader volume
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count: uploaderCount, error: countErr } = await supabase
        .from('exam_papers')
        .select('id', { count: 'exact', head: true })
        .eq('uploader_id', paper.uploader_id)
        .gt('created_at', twentyFourHoursAgo);
        
      if (countErr) throw countErr;
      
      if (uploaderCount > 5) {
        flags.push('Unusual upload volume — possible spam');
      }
      
      // Apply Decision
      if (flags.length === 0) {
        // Approve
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
        } else if (pErr) {
          console.error(`Failed to fetch profile for rep increment: ${paper.uploader_id}`, pErr.message);
        }
        
        await sendOnce(supabase, 'PAPER_APPROVED_NOTIF', paper.id, {
          user_id: paper.uploader_id,
          type: 'paper_approved',
          title: 'Your paper has been approved',
          body: `Your paper "${paper.title}" is now live in the MNUC Vault. You earned 10 reputation points.`,
          link: '/vault.html'
        });
        
        await logAction(supabase, runId, 'VAULT', 'PAPER_AUTO_APPROVED', 'exam_papers', paper.id, 'All checks passed', 'approved', 'info');
        approved++;
      } else {
        // Reject
        await sendOnce(supabase, 'PAPER_REJECTED_NOTIF', paper.id, {
          user_id: paper.uploader_id,
          type: 'system',
          title: 'Your paper needs attention',
          body: `Your paper "${paper.title}" could not be auto-approved: ${flags.join(', ')}. Please resubmit with corrections.`,
          link: '/vault.html'
        });
        
        await logAction(supabase, runId, 'VAULT', 'PAPER_AUTO_REJECTED', 'exam_papers', paper.id, flags.join(', '), 'rejected', 'warning');
        rejected++;
      }
    } catch (err) {
      console.error(`Failed to evaluate paper ${paper.id}:`, err);
    }
  }

  // STEP 4: High volume alert
  try {
    if (approved > 5) {
      await sendWhatsApp(supabase, `[MNUC-AGENT / VAULT] High volume: ${approved} papers auto-approved this run. Manual spot-check recommended.`, 'WARNING');
    }
  } catch (err) { console.error('Step 4 (High volume alert) failed:', err); }

  // STEP 5: Log VAULT_END
  try {
    const expectedNextRun = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await logAction(supabase, runId, 'VAULT', 'VAULT_END', 'agent_logs', runId, 'Vault run complete', JSON.stringify({ approved, rejected, total: approved + rejected }), 'info', expectedNextRun);
  } catch (err) { console.error('Step 5 (Log end) failed:', err); }

  return {
    statusCode: 200,
    body: JSON.stringify({ runId, approved, rejected, total: approved + rejected })
  };
};