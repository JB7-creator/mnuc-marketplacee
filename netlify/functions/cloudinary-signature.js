const crypto = require('crypto');
const { envValue, requireUser } = require('./supabase-server');

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204 };
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  let user;
  try { user = await requireUser(event); }
  catch (error) { return json(error.statusCode || 401, { error: error.message }); }

  const cloudName = envValue('CLOUDINARY_CLOUD_NAME');
  const apiKey = envValue('CLOUDINARY_API_KEY');
  const apiSecret = envValue('CLOUDINARY_API_SECRET');
  if (!cloudName || !apiKey || !apiSecret) {
    return json(503, { error: 'Cloudinary signed uploads are not configured.' });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `mnuc-market/${user.id}`;
  const params = {
    folder,
    timestamp,
    transformation: 'c_limit,w_1600/q_auto/f_auto'
  };
  const payload = Object.keys(params)
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('&');
  const signature = crypto
    .createHash('sha1')
    .update(`${payload}${apiSecret}`)
    .digest('hex');

  return json(200, {
    cloudName,
    apiKey,
    folder,
    timestamp,
    transformation: params.transformation,
    signature
  });
};
