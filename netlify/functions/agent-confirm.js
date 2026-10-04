// netlify/functions/agent-confirm.js
const {
  createSupabaseClient,
  generateRunId,
  logAction
} = require('./agent-utils');

// Helper to build the HTML response
function htmlResponse(statusCode, message) {
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MNUC Market Agent</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0E2040; font-family: sans-serif; }
    .box { text-align: center; padding: 2rem; max-width: 400px; }
    h2 { color: #C9A227; margin-bottom: 1rem; }
    p { color: #ffffff; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="box">
    <h2>MNUC Market</h2>
    <p>${message}</p>
  </div>
</body>
</html>`;

  return {
    statusCode,
    headers: { 'Content-Type': 'text/html' },
    body: html
  };
}

exports.handler = async (event) => {
  try {
    // GUARD: Only accept GET requests
    if (event.httpMethod !== 'GET') {
      return htmlResponse(400, 'Invalid request method.');
    }

    // PARSE PARAMS
    const token = event.queryStringParameters?.token;
    const action = event.queryStringParameters?.action;

    if (!token || !action || !['approve', 'deny'].includes(action)) {
      return htmlResponse(400, 'Invalid request. Token and action are required.');
    }

    const supabase = createSupabaseClient();
    const runId = generateRunId();

    // QUERY TOKEN
    let tokenRow;
    try {
      const { data, error } = await supabase
        .from('agent_confirm_tokens')
        .select('id, token, action_type, payload, target_id, created_at')
        .eq('token', token)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString());
        
      if (error) throw error;
      if (!data || data.length === 0) {
        return htmlResponse(400, 'This link has already been used or has expired. Check WhatsApp for the latest status.');
      }
      
      tokenRow = data[0];
    } catch (err) {
      console.error('Token query failed:', err);
      return htmlResponse(500, 'Error verifying token. Please try again.');
    }

    // IF action === 'approve'
    if (action === 'approve') {
      const actionType = tokenRow.action_type;
      const targetId = tokenRow.target_id;

      if (actionType === 'PERMANENT_BAN') {
        try {
          await supabase.from('profiles').update({ is_banned: true }).eq('id', targetId);
          await logAction(supabase, runId, 'CONFIRM', 'PERMANENT_BAN_APPLIED', 'profiles', targetId, 'Admin approved via confirm link', 'banned', 'warning', null);
          await supabase.from('agent_confirm_tokens').update({ status: 'approved', resolved_at: new Date().toISOString() }).eq('id', tokenRow.id);
          return htmlResponse(200, 'Action approved. User has been permanently banned. You can close this page.');
        } catch (err) {
          console.error('Approve PERMANENT_BAN failed:', err);
          return htmlResponse(500, 'Failed to apply ban.');
        }

      } else if (actionType === 'PERMANENT_DELETE_LISTING') {
        try {
          await supabase.from('listings').update({ status: 'deleted' }).eq('id', targetId);
          await logAction(supabase, runId, 'CONFIRM', 'PERMANENT_DELETE_LISTING_APPLIED', 'listings', targetId, 'Admin approved via confirm link', 'deleted', 'warning', null);
          await supabase.from('agent_confirm_tokens').update({ status: 'approved', resolved_at: new Date().toISOString() }).eq('id', tokenRow.id);
          return htmlResponse(200, 'Action approved. Listing has been permanently deleted. You can close this page.');
        } catch (err) {
          console.error('Approve PERMANENT_DELETE_LISTING failed:', err);
          return htmlResponse(500, 'Failed to delete listing.');
        }

      } else {
        try {
          await logAction(supabase, runId, 'CONFIRM', 'UNKNOWN_ACTION_TYPE', 'agent_confirm_tokens', tokenRow.id, 'Unknown action_type: ' + actionType, 'ignored', 'warning', null);
          await supabase.from('agent_confirm_tokens').update({ status: 'denied', resolved_at: new Date().toISOString() }).eq('id', tokenRow.id);
          return htmlResponse(400, 'Unknown action type. No changes were made. Contact the developer.');
        } catch (err) {
          console.error('Unknown action handling failed:', err);
          return htmlResponse(500, 'Failed to process unknown action.');
        }
    }
  }

    // IF action === 'deny'
    if (action === 'deny') {
      try {
        await supabase.from('agent_confirm_tokens').update({ status: 'denied', resolved_at: new Date().toISOString() }).eq('id', tokenRow.id);
        await logAction(supabase, runId, 'CONFIRM', 'ACTION_DENIED', 'agent_confirm_tokens', tokenRow.id, 'Admin denied via confirm link', 'denied', 'info', null);
        return htmlResponse(200, 'Action denied. No changes were made. You can close this page.');
      } catch (err) {
        console.error('Deny action failed:', err);
        return htmlResponse(500, 'Failed to process denial.');
      }
    }

    // Fallback
    return htmlResponse(400, 'Invalid request parameters.');

  } catch (err) {
    console.error('Unexpected error in agent-confirm:', err);
    return htmlResponse(500, 'An unexpected error occurred. Please try again or contact the developer.');
  }
};