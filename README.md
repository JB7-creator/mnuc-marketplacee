# MNUC Market - Campus Marketplace

The student marketplace for Mama Ngina University College (MNUC), Juja Campus.

## Stack

- Vanilla HTML, CSS, and JavaScript
- Supabase for Auth, Postgres, Storage, and Realtime
- Cloudinary for image uploads
- Netlify Functions for M-Pesa Daraja and Stripe helpers
- Netlify hosting

## Local Development

Install dependencies:

```bash
npm install
```

Start the local frontend server:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

Always use `http://localhost:3000` for local testing. Opening HTML files directly with `file://` breaks auth redirects and API calls.

## Main Pages

- `index.html` - homepage
- `login.html` - sign in
- `signup.html` - student registration
- `browse.html` - search and filters
- `listing.html` - listing detail
- `post.html` - post a listing
- `dashboard.html` - user dashboard
- `admin.html` - admin panel
- `shop.html`, `deals.html`, `events.html`, `directory.html`, `support.html` - marketplace support pages

## Environment Variables

Frontend Supabase credentials are configured in `js/config.js`.

Server-side Netlify Functions need these environment variables when live integrations are enabled:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_ANON_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
MPESA_CONSUMER_KEY=
MPESA_CONSUMER_SECRET=
MPESA_SHORTCODE=
MPESA_PASSKEY=
MPESA_CALLBACK_URL=
MPESA_ENV=sandbox
STRIPE_SECRET_KEY=
STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
SITE_URL=https://mnuc-marketplace.netlify.app
REQUIRE_DEPLOY_SECRETS=false
```

See `.env.example` and `.env.local.example` for fuller notes.

## Useful Commands

```bash
npm run build
npm run lint
npm test
node scripts/generate-sitemap.js
node scripts/populate_listings.js --preview
```

To run Netlify Functions locally, use Netlify CLI:

```bash
netlify dev
```

## Notes

- `START_DEV.md` contains the shortest local runbook.
- The legacy storage-rules archive is historical only; active auth, database, and storage code uses Supabase.
- Cloudinary signed upload support depends on the Cloudinary server env vars above.
- M-Pesa STK Push requires Netlify Functions and valid Daraja credentials.
