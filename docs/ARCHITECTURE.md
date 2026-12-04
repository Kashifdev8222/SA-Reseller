# Architecture

Status: Phase 1 foundation is in the repository. Open business decisions stay unset.

## System shape

RA Reseller is a modular monolith:

- One React application for the public site, reseller dashboard, admin dashboard, and warehouse dashboard.
- One Express API that owns validation, authorization, stock, pricing, and workflows.
- Supabase PostgreSQL for relational data, Supabase Auth for identity, and Supabase Storage for product images and later documents.
- SQL migrations in the repository.

The browser talks to Supabase Auth for the session and to Express for every business operation. It does not query business tables with the public Supabase client.

```mermaid
flowchart TB
  browser[React SPA]
  auth[Supabase Auth]
  api[Express API]
  db[(PostgreSQL)]
  storage[Supabase Storage]
  browser --> auth
  browser --> api
  api --> auth
  api --> db
  api --> storage
```

PostgreSQL Row Level Security is defense in depth. In v1, anon and authenticated roles have no grants on business tables. The API connects with the service role after it has authenticated the user and checked permissions. The service-role key lives only in server environment variables.

## Repository layout to create in Phase 1

```text
apps/web/                 React, Vite, TypeScript
apps/api/                 Express, TypeScript
  src/modules/            catalog, inventory, reservations, purchases,
                          allocations, fulfillment, shipping, payments,
                          notifications, reporting, identity, audit
  src/middleware/         auth, permission, error, idempotency
  src/lib/                db, supabase admin, logger
supabase/migrations/      SQL schema, RLS, stock functions
packages/contracts/       Shared Zod schemas and API types
docs/                     This documentation set
```

`packages/contracts` exists so the form schemas and the API schemas cannot drift. It is still one deployable system, not a microservice mesh.

Redis, BullMQ, Socket.IO, payment gateways, and courier APIs stay out of the process until their phase. Module interfaces should leave a place for them without adding the infrastructure now.

## Frontend

React Router layouts:

| Area | Path | Who |
| --- | --- | --- |
| Public | `/`, `/catalog`, `/products/:slug`, `/categories/:slug`, `/how-it-works`, `/dropshipping`, `/about`, `/contact`, `/terms`, `/privacy`, `/register`, `/login` | Everyone |
| Reseller | `/app/*` | Active reseller, except profile while pending |
| Admin | `/admin/*` | Permission `admin.access` |
| Warehouse | `/warehouse/*` | Permission `warehouse.access` |

TanStack Query loads server state. React Hook Form and Zod handle forms. The web app does not duplicate stock or price calculations. It displays the quote the API returns.

UI is original. Reference analysis in `docs/REFERENCE_ANALYSIS.md` guides catalog browsing, filters, galleries, and responsive behaviour.

## Backend modules

Each module owns its routes, service, and data access. Cross-module writes go through a service function, not through another module’s tables from a controller.

| Module | Responsibility |
| --- | --- |
| identity | Profile, reseller profile, addresses, roles, invitations for staff |
| catalog | Categories, brands, products, variants, images |
| inventory | Warehouses, balances, ledger, receipts, adjustments |
| reservations | Holds, expiry, cancellation, conversion request |
| purchases | Wholesale purchase and confirmation |
| allocations | Reseller stock that fulfillment is allowed to consume |
| fulfillment | Requests, recipient snapshot, status machine |
| shipping | Methods, zones, couriers, shipments, tracking, packing-slip projection |
| pricing | Charge rules and quotes |
| payments | Payment records, events, invoices, refunds |
| notifications | In-app notifications |
| reporting | Read models for the three dashboards |
| audit | Activity log written by the other modules |
| settings | Platform settings key-value store |

## Request lifecycle

1. The SPA sends `Authorization: Bearer <supabase access token>`.
2. Express verifies the token with Supabase Auth.
3. Express loads `user_roles` and permissions from PostgreSQL. It does not trust a role embedded in the client.
4. The permission middleware rejects missing permissions.
5. Zod parses the body and query.
6. The service runs in a transaction when it touches stock or money.
7. Errors use one JSON shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Not enough available stock.",
    "details": {}
  }
}
```

Stock and payment creates require `Idempotency-Key`. A repeated key with the same user and route returns the original result.

## Authentication flows

**Reseller registration**

1. The API asks Supabase Admin to create the auth user, or the client completes Supabase sign-up and a database trigger creates `profiles`.
2. The implementation choice in Phase 2 is the trigger plus an API call that completes the reseller profile. The trigger keeps a profile from being missing if sign-up happens.
3. `reseller_profiles.status` follows BD-02. Pending users can maintain a profile and cannot reserve, purchase, or fulfill.
4. Staff accounts are created only by a Super Admin invitation. Public registration always means reseller.

**Login**

Supabase email and password. The SPA stores the session with the Supabase client. Express is stateless aside from the database.

Password reset and email verification use Supabase. No passwords are stored in application tables.

## Authorization

Permission codes are the dotted strings in `docs/API.md`. Examples are `catalog.write`, `inventory.write`, `reservation.create`, `fulfillment.transition`, and `payment.checkout`. There is no parallel set such as `catalog.product.write` or `inventory.adjust`.

Roles are rows. `role_permissions` binds them. Adding a future “Finance admin” role is data, not a code fork.

Reseller queries are scoped by `reseller_profile_id`. Warehouse queries are scoped by `warehouse_assignments`. Super Admin bypasses scope and is still audited.

## Inventory transaction boundary

Available stock is:

```text
available = on_hand - reserved_quantity - payment_hold_quantity - allocated_quantity
```

Invariants, enforced by constraints and by the only write functions the API may call:

- `on_hand`, `reserved_quantity`, `payment_hold_quantity`, and `allocated_quantity` are never negative.
- `on_hand >= reserved_quantity + payment_hold_quantity + allocated_quantity`.
- A reservation increases `reserved_quantity` and does not change `on_hand`.
- Starting checkout moves free stock, or reserved stock, into `payment_hold_quantity`. It does not allocate.
- The 72-hour expiry releases only quantity that is still reserved. It does not release an active payment hold.
- Verified full payment converts an active payment hold into `allocated_quantity`.
- If that hold has already been released, payment success does not allocate. Captured funds become a required refund. An uncaptured authorization is voided.
- On a paid allocation, `quantity_committed + quantity_fulfilled + quantity_released <= quantity_allocated`.
- Creating a fulfillment request increases `quantity_committed`. Cancellation decreases it. Dispatch moves it into `quantity_fulfilled` and decreases `on_hand` and `allocated_quantity` together.
- Every balance change inserts an `inventory_movements` row with the balances after the change.

The write path locks the `inventory_balances` row for that variant and warehouse (`SELECT … FOR UPDATE`), checks available quantity, updates the balance, and inserts the movement. Checkout and reservation expiry also lock the reservation row. Catalog code cannot update those columns directly.

This is the mechanism behind “never oversell”. The payment provider is opened only after the payment hold commits. A late provider event locks the purchase and the hold, and allocates only when that hold is still `active`.

The payment-hold length is BD-25 and is unset. Delivery collection timing is a separate unset setting. A wholesale payment never marks a delivery charge paid. Packing changes fulfillment status only. It does not write a charge. Backorders stay off unless BD-22 is changed.

## Pricing

The pricing module selects one delivery rule. It does not price packing. An explicit rule amount of 0 pence is free delivery. If no rule matches, the quote fails with `NOT_CONFIGURED`. Fulfillment confirmation copies the delivery result into `fulfillment_charges`. A failed delivery later copies the matching failed-delivery rule the same way. Historical rows keep the snapshot if the rule later changes.

## Fulfillment and documents

Status changes go through one transition service. Purchase confirmation is separate: it runs only after the online payment for the full wholesale total is recorded as paid, and that same transaction creates the allocation.

Moving a shipment to Failed Delivery records the reseller’s charge when a failed-delivery rule matches. When no rule matches, the failure and its reason are stored and no amount is written.

The customer-facing parcel is a separate read model. For direct-to-customer delivery it includes the reseller logo, brand name, branding details, recipient, item names and quantities, and the reseller order reference. It excludes wholesale price, internal charges, and confidential warehouse identity.

## Money and UK VAT

BD-03 is decided. RA Reseller operates in the United Kingdom and the only transaction currency is GBP. Amounts are `bigint` pence with code `GBP` and symbol `£`. Floating-point currency is not stored. English (UK) formatting applies to language, digit grouping, and dates.

Tax settings hold VAT registration status, VAT number, the price-entry mode (`exclusive` or `inclusive`), and a table of VAT rates. Registration stays false, the VAT number stays empty, no percentage is active, and no entry mode is selected until an administrator sets them. Quotes store net, VAT, and gross in pence. Unregistered documents use 0 VAT pence and omit the VAT number. There is no foreign-currency conversion.

A purchase payment must equal the full wholesale gross amount. That payment is separate from the delivery charge. The purchase is confirmed and stock is allocated only when the provider event is verified and the payment hold is still active. The provider is not selected. The payment module will call a provider interface. It does not confirm purchases from a manually marked bank transfer.

RA Reseller does not offer COD and does not collect the end customer’s payment. The reseller may take COD or any other payment from their own customer outside the platform. Those arrangements are not stored or settled here.

Invoice lines are product, delivery, failed delivery, adjustment, and VAT. Delivery and failed delivery are the only charge-rule types. An adjustment is a staff-authorized signed amount with a reason, not a charge rule and not a packing charge. The reseller ledger records what the reseller owes RA Reseller. It does not record what the reseller’s customer paid.

## Reservations

A reservation expires 72 hours after creation. The expiry function releases quantity that is still reserved. It does not take quantity out of an active payment hold. If checkout ends without payment and the reservation is still inside 72 hours, the hold returns to the reservation. If the 72 hours have ended, the hold returns to available stock. The duration is not an admin setting.

## Realtime and jobs

Phase 1 through Phase 9 poll with TanStack Query. Socket.IO can publish fulfillment status later without changing the status table. Email is a notification channel, not a separate workflow.

## Observability and deployment shape

Phase 12, not now:

- Node process behind Nginx and HTTPS.
- Structured logs with request id.
- PostgreSQL backups through Supabase.
- Secrets only in the server environment.
- Separate Supabase projects or at least separate keys for local, staging, and production.

Local development uses the Supabase CLI or a hosted development project. Production keys are never committed.

## Boundaries that stay fixed

- Express is the only component allowed to perform multi-step stock and money transactions.
- The end customer is a recipient snapshot.
- Resellers do not write catalog products.
- Reservations, purchases, allocations, and fulfillment requests remain different tables.
