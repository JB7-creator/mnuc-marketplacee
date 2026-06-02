const required = [
  'MPESA_CONSUMER_KEY',
  'MPESA_CONSUMER_SECRET',
  'MPESA_PASSKEY',
  'STRIPE_SECRET_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET'
];
const missing = required.filter(key => !String(process.env[key] || '').trim());
const hasSupabaseUrl = ['SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'].some(key => String(process.env[key] || '').trim());
const strictDeploySecrets = String(process.env.REQUIRE_DEPLOY_SECRETS || '').toLowerCase() === 'true';

if (strictDeploySecrets && missing.length) {
  console.error(`Missing required deployment environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

if (strictDeploySecrets && !hasSupabaseUrl) {
  console.error('Missing Supabase project URL: set SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL in deployment environment variables.');
  process.exit(1);
}

if (missing.length || !hasSupabaseUrl) {
  const missingSupabase = hasSupabaseUrl ? [] : ['SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL'];
  console.warn(`Deploying without live payment/admin secrets. Missing: ${[...missing, ...missingSupabase].join(', ')}.`);
  console.warn('Set REQUIRE_DEPLOY_SECRETS=true in Netlify when you are ready to enforce production payment credentials.');
} else {
  console.log('Required deployment environment variables are present.');
}
// CODEX FIX: Fails Netlify builds clearly when payment credentials are missing.
// CODEX FIX: Also validates Supabase service-role credentials required by maintenance/admin paths.
// CODEX FIX: Allows demo/static deploys without secrets unless strict production validation is enabled.
