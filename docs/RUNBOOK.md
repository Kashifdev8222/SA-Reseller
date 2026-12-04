# RA Reseller runbook

The live site is one Render web service. It still answers at `https://sa-reseller.onrender.com` until that service is renamed. The public name to use is `https://ra-reseller.onrender.com`. It serves the website and the API. The database is the hosted Supabase project. Secrets stay in Render and in the local `.env` files. They are not committed.

Rename the existing service in the Render dashboard under Settings → Name, to `ra-reseller`. That changes the address. Do not change `name` in `render.yaml`. A different name there makes Render create a second empty service and leaves the secrets on the old one.

After the rename, set `CORS_ORIGINS` to `https://ra-reseller.onrender.com` and point the Stripe webhook at `https://ra-reseller.onrender.com/api/v1/payments/provider-events`.

## What is running

- Build: `npm install --include=dev && npm run build -w @sa/web`
- Start: `npm run start -w @sa/api`
- Health: `GET /api/v1/health`
- The health body says whether the database is connected. It does not include keys or passwords.
- Each request writes one JSON log line with a request id, method, path, status, and time. The line does not include the request body, the card payment, or the service-role key.
- Render keeps those logs. The free service sleeps when nobody is using it. The first visit after that waits for it to wake.

## Environment

Set these on Render. Leave the values out of git.

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `CORS_ORIGINS` set to the live address. That is `https://sa-reseller.onrender.com` until the service is renamed, then `https://ra-reseller.onrender.com`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

Leave `VITE_API_BASE_URL` unset so the live site calls the API on the same host. Do not put the database password on Render. The API uses the Supabase service-role key.

Stripe sends payment notifications to `https://sa-reseller.onrender.com/api/v1/payments/provider-events` until the service is renamed, then to `https://ra-reseller.onrender.com/api/v1/payments/provider-events`.

## Backups

Supabase keeps the database backups. Restore from the Supabase project, not from a file in this repository. Before a restore, write down the current migration name so the code and the database still match.

## A later VPS

The same build can move behind Nginx and HTTPS without a second copy of the business rules.

1. Install Node 22 on the server.
2. Clone the repository. Do not copy `.env` from git. Create `/etc/sa-reseller.env` with the same variable names as Render, readable only by the service user.
3. Build the site and start the API on `127.0.0.1:4000`.
4. Nginx proxies `https://` the public name to that port and forwards `X-Request-Id` when the caller sends one.
5. Issue the certificate with the server’s HTTPS tool. HTTP redirects to HTTPS.
6. The process manager restarts the API and keeps stdout as the log.
7. Backups stay on Supabase. The VPS does not become a second database.

## Still closed

Email and text messages are not sent. Cancelling a fulfillment is not open. VAT, the legal footer, and a delivery price are not invented by this runbook. A delivery price is saved in Admin → Delivery. A missing price is not free.
