# Development plan

Status: Phases 0 to 12 are in the repository. Stripe, the 30-minute hold, and UK tracked stay temporary. No delivery price is stored. Cancellation, email, and SMS stay closed. The live host is Render. See `docs/RUNBOOK.md`.

## Read this first

1. `docs/REQUIREMENTS.md` — behaviour and open decisions.
2. `docs/ARCHITECTURE.md` — system shape.
3. `docs/DATABASE.md` — entities, stock rules, and ER diagram.
4. `docs/API.md` — route and permission contract.
5. `docs/REFERENCE_ANALYSIS.md` — what the captured sites contribute.
6. `PROJECT_PROGRESS.md` — current phase.

When a later phase changes behaviour, update the matching document in the same change.

## Approval gate

Development started from the confirmed decisions. Open rows in `docs/REQUIREMENTS.md` are still open. A reply of “approve all recommendations” accepts every recommendation in that table. Name any BD id you want handled differently.

Do not invent a VAT rate, VAT registration, a price-entry mode, or a delivery price. Stripe, a 30-minute checkout hold, and the UK tracked method are temporary until they are confirmed. Already decided: United Kingdom, GBP pence with symbol `£`, English (UK) formatting, 72-hour reservations with automatic release, online payment of the full wholesale price before allocation, no storage feature, no packing charge, admin-configured delivery including an explicit free amount, reseller branding on direct-to-customer parcels, reseller-paid failed-delivery charges, and no end-customer payment collection.

## Phase plan

| Phase | Build | Done when |
| --- | --- | --- |
| 0 | These documents | You have approved them and the BD list |
| 1 | npm workspaces, Vite React app, Express app, shared Zod package, env examples, Supabase clients, base layout, migrations for the approved schema, RLS with no public table grants | Both apps boot locally. Migrations apply. Service-role key is server-only. Health route responds |
| 2 | Supabase email auth, profile trigger, reseller profile, staff invitation, permission middleware | Built. Pending reseller is blocked from stock actions. Staff route rejects a reseller token. Tests cover both |
| 3 | Public pages and catalog read API, search and filters | Guest and reseller views match BD-01. Pages work at phone and desktop width |
| 4 | Admin catalog, warehouses, receipts, adjustments, ledger | Two concurrent holds cannot oversell. Ledger row written for each change |
| 5 | Reseller profile, catalog actions, reservations, purchases, checkout holds | A reservation expires at 72 hours and releases quantity that is still reserved. Checkout holds stock until payment, failure, cancellation, or hold expiry. Allocation happens only after verified full payment of an active hold |
| 6 | Fulfillment form, recipient snapshot, validation against allocations | Request stores reseller reference, recipient, and the delivery charge the reseller saw. It does not create a customer user |
| 7 | Delivery rules, failed-delivery rules, shipment record, reseller-branded parcel | A missing delivery rule returns `NOT_CONFIGURED`. A saved £0 rule is free. The parcel includes the reseller logo and branding and omits wholesale price |
| 8 | Online wholesale payment, invoices, reseller transactions, adjustments | The purchase is confirmed only by a verified full payment while the hold is active. A late capture becomes a required refund instead of an allocation. Delivery charges stay on their own unpaid quote. Adjustments are staff entries, not packing charges |
| 9 | Warehouse queue and the status graph, dispatch ledger movement, failed delivery | Illegal transitions fail. Concurrent fulfillment requests cannot commit the same allocation. Dispatch reduces on-hand and allocated together. Failed delivery charges the reseller only when a rule matches, and records no fee when it does not |
| 10 | In-app notifications and overview reports | Each actor sees only their scope |
| 11 | End-to-end, concurrency, authorization, quote, and payment-record tests. Security and performance pass | Release checklist in this file is complete |
| 12 | Production env, VPS, Nginx, HTTPS, backups, logs | Documented runbook. Secrets stay off git |

Phases are sequential. A later phase may leave a screen in a clear empty state if it depends on data from the next phase, and must say so in the UI rather than fake the workflow.

## Engineering conventions

- TypeScript strict mode in both apps.
- ESLint and Prettier once Phase 1 adds them.
- Module folders match `docs/ARCHITECTURE.md`.
- Controllers parse input, call a service, and map errors. SQL and stock locks stay in the data-access or database function layer.
- Zod schemas in `packages/contracts` are imported by forms and by route handlers.
- Errors thrown as typed application errors and converted by one Express error middleware.
- No business prices in source code.
- User-facing copy does not promise profit.
- Environment files: `.env.example` committed, `.env` ignored.

### Environment variables

Web:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_BASE_URL`

API:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CORS_ORIGINS`
- `PORT`
- `NODE_ENV`

The service-role key is never prefixed with `VITE_`.

### Testing

From Phase 2 onward, each phase adds tests for the rules it introduces.

Required before Phase 12:

- Reseller cannot call admin or warehouse mutations.
- Warehouse token cannot read another warehouse’s queue.
- Anonymous catalog response matches BD-01.
- Parallel reservation requests stop at available quantity.
- A reservation older than 72 hours no longer reduces available stock unless its quantity is in an active checkout hold.
- Two concurrent checkouts cannot hold the same available units.
- A provider success after the hold has been released does not allocate and creates a required refund when funds were captured.
- Two fulfillment requests cannot commit the same allocated units.
- Status skips are rejected.
- Cancelling a fulfillment releases the commitment. Dispatch moves it to fulfilled quantity.
- A purchase with no successful full payment has no allocation.
- A saved delivery quote stays unpaid when the wholesale payment succeeds.
- A missing delivery rule does not become £0.
- A failed delivery with no matching rule stores the failure and no fee.
- The direct-to-customer parcel payload includes branding fields and has no wholesale field.
- Idempotent replay does not double-hold stock or double-allocate.

Use a disposable database or a rolled-back transaction. Do not point tests at production.

### Verification of the UI

Phases that change pages are checked in a browser: the main flow, the empty and error states, and a narrow viewport as well as desktop. Catalog, dashboards, and the fulfillment form are the flows that need that check.

## Local run

From the repository root, after `npm install`:

- `npm run dev:api` — API on port 4000
- `npm run dev:web` — site on port 5173
- `npm run typecheck`
- `npm run verify:schema` — applies `supabase/migrations` to an embedded Postgres and checks the seed

The live values belong in `apps/api/.env` and `apps/web/.env`. `.env.example` stays empty of secrets. Without the Supabase values the API still serves `GET /api/v1/health` and reports `database: not_configured`. A configured project with no migrations reports `schema_missing`. The service-role key stays in the API environment only.

## Deploy on Render

The first live host is one Render web service, defined in `render.yaml`. The API serves both `/api/v1` and the built site. Supabase stays the database. A later VPS move can replace this host without changing the app.

1. Put this folder in a Git repository and push it to GitHub. Do not commit `apps/api/.env` or `apps/web/.env`.
2. In Render, create a Blueprint from `render.yaml`, or a Web Service with:
   - Build: `npm install --include=dev && npm run build -w @sa/web`
   - Start: `npm run start -w @sa/api`
   - Health check: `/api/v1/health`
3. Set these environment variables on that service:
   - `SUPABASE_URL` — the project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — server only. Never a `VITE_` name
   - `VITE_SUPABASE_URL` — the same project URL. Render reads this during the build
   - `VITE_SUPABASE_ANON_KEY` — the public anon key
   - `CORS_ORIGINS` — the Render site URL. Today that is `https://sa-reseller.onrender.com`. After the service is renamed in the Render dashboard it is `https://ra-reseller.onrender.com`
4. Leave `VITE_API_BASE_URL` unset so the live site calls the API on the same host.
5. Apply the SQL migrations to the Supabase database before expecting `database: connected`. The health check still returns HTTP 200 when the schema is missing, so Render can boot.

The free Render service sleeps after a period with no traffic. The first visit after that waits for it to wake.

Phase 12 can still move the same build to a VPS, Nginx, and HTTPS. Backups stay with the Supabase project.

## Documentation duty

`PROJECT_PROGRESS.md` is updated at the end of each phase with what shipped, what is blocked, and which BD items are still open. If implementation has to diverge from this plan, the document changes first and the reason is recorded.
