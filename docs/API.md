# API

Status: Phase 0 contract. Routes are implemented in the phase that owns the module. Base path: `/api/v1`.

## Conventions

- JSON requests and responses.
- `Authorization: Bearer <supabase access token>` on every route except `GET /health` and explicitly public catalog reads.
- Staff and reseller writes that change stock or money require header `Idempotency-Key`.
- Pagination: `page` (default 1) and `limit` (default 20, maximum 100). Response:

```json
{
  "data": [],
  "page": 1,
  "limit": 20,
  "total": 0
}
```

- Single resource: `{ "data": {} }`.
- Errors: `{ "error": { "code": "STRING", "message": "Human readable", "details": {} } }` with an HTTP status.
- Timestamps are ISO-8601 UTC. Transaction money fields are integer pence. `currencyCode` is `GBP` and `currencySymbol` is `£`. Display language, grouping, and dates use English (UK). VAT registration, VAT number, VAT rates, and price-entry mode come only from tax settings.
- Clients send camelCase. The server is the source of totals, stock, and allowed status changes.

Common codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `INSUFFICIENT_STOCK`, `INVALID_STATUS`, `IDEMPOTENCY_CONFLICT`, `PAYMENT_REQUIRED`, `NOT_CONFIGURED`, `CONFLICT`.

`NOT_CONFIGURED` is used when a required decision or charge rule is missing. The handler must not guess a price, tax rate, or reservation duration.

## Permission codes

Seeded with roles in Phase 2.

| Code | Super Admin | Reseller | Warehouse |
| --- | --- | --- | --- |
| `admin.access` | yes | | |
| `warehouse.access` | yes | | yes |
| `identity.staff.manage` | yes | | |
| `identity.reseller.review` | yes | | |
| `catalog.read` | yes | yes | yes |
| `catalog.write` | yes | | |
| `inventory.read` | yes | own allocation read uses `allocation.read` | yes |
| `inventory.write` | yes | | yes |
| `reservation.create` | | yes | |
| `reservation.read` | yes | own | |
| `purchase.create` | | yes | |
| `purchase.read` | yes | own | |
| `allocation.read` | yes | own | yes |
| `fulfillment.create` | | yes | |
| `fulfillment.read` | yes | own | assigned |
| `fulfillment.transition` | yes | | yes |
| `shipping.manage` | yes | | |
| `pricing.manage` | yes | | |
| `pricing.quote` | yes | yes | |
| `payment.checkout` | | yes | |
| `payment.read` | yes | own | |
| `payment.refund` | yes | | |
| `invoice.read` | yes | own | |
| `returns.manage` | yes | | yes, operational only |
| `settings.manage` | yes | | |
| `audit.read` | yes | | |
| `report.admin` | yes | | |
| `report.warehouse` | yes | | yes |

Own-record checks are additional to the permission. A reseller with `fulfillment.read` still cannot open another reseller’s id.

## Health and session

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | public | Process up |
| GET | `/me` | authenticated | Profile, roles, reseller status |
| PATCH | `/me` | authenticated | Name and phone |
| PUT | `/me/reseller-profile` | reseller role | Business profile |
| GET, POST, PATCH, DELETE | `/me/addresses` | active reseller | Own addresses |

Reseller registration completes through Supabase Auth. `PUT /me/reseller-profile` is safe to call immediately after first login and creates the profile if the trigger has only created `profiles`.

Staff accounts are created by an administrator with a password. No invitation email is sent. `POST /admin/staff` accepts `email`, `fullName`, `password` (at least 8 characters) and `role`. `PATCH /admin/staff/:id/password` sets a new password for someone already on the team.

| Method | Path | Permission |
| --- | --- | --- |
| POST | `/admin/staff` | `identity.staff.manage` |
| PATCH | `/admin/staff/:id/password` | `identity.staff.manage` |
| PATCH | `/admin/users/:id/roles` | `identity.staff.manage` |
| PATCH | `/admin/users/:id/status` | `identity.staff.manage` |
| GET, POST | `/admin/resellers` | `identity.reseller.review`. POST takes the same business details as public registration: full name, business name, business email, phone number, optional website, optional company number, business address, town, UK postcode, password, and whether to approve now. |
| POST | `/admin/resellers/:id/approve` | `identity.reseller.review` |
| POST | `/admin/resellers/:id/reject` | `identity.reseller.review` |
| POST | `/admin/resellers/:id/suspend` | `identity.reseller.review` |

## Catalog

Public routes, if BD-01 allows a public catalog, omit wholesale fields for anonymous callers.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/catalog/categories` | public or `catalog.read` |
| GET | `/catalog/brands` | public or `catalog.read` |
| GET | `/catalog/products` | public or `catalog.read` |
| GET | `/catalog/products/:slug` | public or `catalog.read` |

Query on the list: `q`, `category`, `brand`, `minPrice`, `maxPrice`, `variantOptions`, `inStock`, `sort` (`newest`, `price_asc`, `price_desc`, `name`).

Admin:

| Method | Path | Permission |
| --- | --- | --- |
| POST, PATCH | `/admin/categories` and `/admin/categories/:id` | `catalog.write` |
| POST, PATCH | `/admin/brands` and `/admin/brands/:id` | `catalog.write` |
| POST | `/admin/products` | `catalog.write` |
| PATCH | `/admin/products/:id` | `catalog.write` |
| DELETE | `/admin/products/:id` | `catalog.write` |
| POST | `/admin/products/:id/variants` | `catalog.write` |
| PATCH | `/admin/variants/:id` | `catalog.write` |
| POST | `/admin/products/:id/images` | `catalog.write` |
| DELETE | `/admin/images/:id` | `catalog.write` |

Image upload accepts multipart, stores the file with the service role, and inserts `product_images`.

## Inventory

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/warehouses` | `inventory.read` | List |
| POST, PATCH | `/admin/warehouses` | `settings.manage` | Create and edit. Warehouse staff do not create sites |
| GET | `/inventory/balances` | `inventory.read` | Filter by warehouse, variant, low stock |
| GET | `/inventory/movements` | `inventory.read` | Ledger |
| POST | `/inventory/receipts` | `inventory.write` | Increase on_hand |
| POST | `/inventory/adjustments` | `inventory.write` | Signed correction with reason |

Reseller allocation read:

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/allocations` | `allocation.read` |

## Reservations and purchases

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/reservations` | `reservation.read` | |
| POST | `/reservations` | `reservation.create` | Body: variant, warehouse optional (default warehouse), quantity. Locks stock for 72 hours |
| POST | `/reservations/:id/cancel` | owner or admin | Releases the remaining hold |
| GET | `/purchases` | `purchase.read` | |
| POST | `/purchases` | `purchase.create` | Direct purchase or purchase from a reservation. Does not hold stock and does not allocate |
| POST | `/payments/checkout` | `payment.checkout` | Holds stock for 30 minutes, then returns a Stripe Checkout URL. Without the Stripe secret key it returns `NOT_CONFIGURED` and holds nothing. An expired reservation is rejected before Stripe is called |
| GET | `/purchases/:id` | `purchase.read` | |
| POST | `/purchases/:id/cancel` | owner, if BD-10 allows the status | Before payment, releases the payment hold. A live reservation receives the quantity back |

`POST /reservations` returns the expiry time, which is exactly 72 hours after creation, and the price snapshot. It does not include a payment or a fulfillment id. There is no deposit endpoint.

## Pricing and fulfillment

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| POST | `/pricing/quotes` | `pricing.quote` | Does not persist. Returns the delivery amount for the requested quantity. No packing selection |
| GET | `/shipping/methods` | authenticated reseller or staff | Active methods only for resellers |
| GET | `/fulfillment-requests` | `fulfillment.read` | Reseller sees own. Staff can filter by status and warehouse |
| GET | `/fulfillment-requests/:id` | `fulfillment.read` | Includes the saved delivery quote and its unpaid collection state |
| POST | `/fulfillment-requests` | `fulfillment.create` | Locks the allocation, commits the quantity, and saves the delivery quote the reseller has seen. Does not mark delivery paid |
| POST | `/fulfillment-requests/:id/cancel` | owner, if BD-10 allows the status | Releases the committed quantity |
| POST | `/fulfillment-requests/:id/transition` | `fulfillment.transition` | Body: `toStatus`, `note`. Dispatch converts the commitment into fulfilled quantity. Failed delivery charges the reseller only when a rule matches. No rule records the failure and writes no fee |
| GET | `/fulfillment-requests/:id/packing-slip` | `fulfillment.read` | Reseller-branded parcel for direct-to-customer. No wholesale fields |
| POST | `/fulfillment-requests/:id/shipment` | `fulfillment.transition` | Courier, method, tracking number |
| POST | `/shipments/:id/events` | `fulfillment.transition` | Tracking update |

Quote response:

```json
{
  "data": {
    "currencyCode": "GBP",
    "currencySymbol": "£",
    "priceEntryMode": null,
    "vatRegistered": false,
    "lines": [
      { "type": "delivery", "description": "Example", "netMinor": 0, "vatMinor": 0, "grossMinor": 0 }
    ],
    "netTotalMinor": 0,
    "vatTotalMinor": 0,
    "grossTotalMinor": 0,
    "missingRules": []
  }
}
```

Amounts are pence. Zero in this example is only a placeholder. A real free delivery is returned only when an administrator has saved a delivery rule of 0 pence. A missing delivery rule returns `NOT_CONFIGURED`. There is no packing line. The margin estimate, when suggested retail exists, is `(suggested retail per unit − wholesale per unit) × quantity − delivery gross for that quantity`. With VAT registration still false, `vatMinor` is 0 and no VAT number is returned. `deliveryCollectionTiming` is `null` until BD collection timing is chosen. Wholesale payment does not change it.

Provider result:

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| POST | `/payments/provider-events` | Stripe signature | Verifies the raw Stripe body. A paid Checkout session converts an active hold into an allocation. If the hold is gone, captured funds are refunded and stock is not allocated. A failed or expired session releases the hold |
| POST | `/admin/adjustments` | `payment.refund` | Signed pence amount, reason, and either a purchase or a fulfillment. Not a charge rule and not a packing charge |

Staff cannot confirm a purchase through a mark-paid action. `payment.record` is not a permission.

Transition body is rejected with `INVALID_STATUS` when the graph in `docs/REQUIREMENTS.md` does not allow it.

## Shipping and fee administration

| Method | Path | Permission |
| --- | --- | --- |
| GET, POST, PATCH | `/admin/couriers` | `shipping.manage` |
| GET, POST, PATCH | `/admin/shipping-methods` | `shipping.manage` |
| GET, POST, PATCH | `/admin/shipping-zones` | `shipping.manage` |
| GET, POST, PATCH | `/admin/charge-definitions` | `pricing.manage` |
| GET, POST, PATCH | `/admin/charge-rules` | `pricing.manage` |
| GET, PATCH | `/admin/tax-settings` | `settings.manage` |
| GET, POST, PATCH | `/admin/vat-rates` | `settings.manage` |

Deleting a rule that is referenced by a snapshot is rejected. Staff deactivate it with `effectiveTo`.

## Payments and invoices

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/payments` | `payment.read` | Reseller account with RA Reseller only |
| GET | `/invoices` | `invoice.read` | |
| GET | `/invoices/:id` | `invoice.read` | |
| GET | `/transactions` | `payment.read` | Reseller statement with RA Reseller |
| POST | `/admin/refunds` | `payment.refund` | Unused until a returns and refund policy is decided |
| GET, POST | `/returns` | `returns.manage` or owning reseller if policy allows | |

Reseller “pay” opens Stripe Checkout for the full wholesale total in GBP. Declaring a bank transfer does not confirm the purchase. The Stripe secret and webhook secret stay on the server.

## Notifications, settings, reports, audit

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/notifications` | authenticated |
| POST | `/notifications/:id/read` | owner |
| GET, PATCH | `/admin/settings/:key` | `settings.manage` |
| GET | `/admin/reports/overview` | `report.admin` |
| GET | `/warehouse/reports/overview` | `report.warehouse` |
| GET | `/admin/activity` | `audit.read` |

Warehouse queue is `GET /fulfillment-requests?view=queue`, scoped to assigned warehouses and operational statuses.

## Warehouse endpoints

These are the same fulfillment and inventory routes, rendered by the warehouse UI:

- Queue, picking, packing, and dispatch use `transition` and `shipment`.
- Receipts and adjustments use `/inventory/receipts` and `/inventory/adjustments`.
- Returns use `/returns` once enabled.

No second write model is introduced for the warehouse.

## Documentation

Phase 1 adds an OpenAPI document generated from the route modules or maintained beside them. This file remains the source of intent if the spec and the code disagree during review. The spec must be updated in the same phase as the route.
