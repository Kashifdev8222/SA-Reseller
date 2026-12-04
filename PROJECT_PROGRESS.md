# SA Reseller progress

Last updated: 4 December 2026.

Current phase: **Phase 7 is implemented locally.** An admin can save a delivery method and a delivery price, including an explicit £0. If no price is saved, a fulfillment request still cannot be confirmed. A parcel slip shows the reseller brand for a customer delivery and hides the wholesale price. Staff can record a tracking number. That record does not dispatch stock. Checkout is still closed, so there is still no paid stock to send.

## Business model on record

SA Reseller supplies the catalog, warehouse, packing, and delivery. A reseller reserves or purchases that stock and sells it through their own channels. Fulfillment delivers to the reseller’s customer or to the reseller. The end customer is not a platform user.

## Phase status

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Discovery and architecture | Complete |
| 1 | Project foundation | Built. Hosted Supabase is not connected yet |
| 2 | Authentication and roles | Built locally. Not on the live site until the next push |
| 3 | Public website and catalog | Built. Guests see suggested retail and in stock or out of stock. Wholesale price and exact quantity are for an active reseller or staff |
| 4 | Admin product and warehouse | Built. Products, the default London warehouse, and stock receipts |
| 5 | Reseller dashboard, reservations, purchases | Built. Reservations hold stock for 72 hours. Purchases stay awaiting payment and do not allocate |
| 6 | Fulfillment requests | Built. A request commits the whole remaining paid allocation, stores the recipient, and stores the delivery quote that was shown. Partials are rejected. No customer user is created |
| 7 | Delivery prices, shipment record, parcel | Built. Admin saves delivery and failed-delivery prices. A missing price stays `NOT_CONFIGURED`. £0 is free only when saved. The parcel omits wholesale price. Tracking does not dispatch stock |
| 8 | Payments and invoices | Not started |
| 9 | Warehouse operations | Not started |
| 10 | Notifications and reporting | Not started |
| 11 | Testing and security | Not started |
| 12 | Deployment | Not started |

## Phase 0 deliverables

| Document | Contents |
| --- | --- |
| `docs/REFERENCE_ANALYSIS.md` | Vinted and Zorwix patterns worth adapting, and the marketplace behaviour that stays out |
| `docs/REQUIREMENTS.md` | Actors, workflows, requirements, and decisions BD-01 to BD-24 |
| `docs/ARCHITECTURE.md` | Modular monolith, module boundaries, auth, and the stock transaction |
| `docs/DATABASE.md` | Entities, ER diagram, stock ledger, charges, payments, RLS |
| `docs/API.md` | `/api/v1` resources, errors, and permissions |
| `docs/DEVELOPMENT.md` | Phase exit criteria and engineering conventions |

## Phase 1

Shipped:

- npm workspaces: `apps/web`, `apps/api`, `packages/contracts`
- Public site shell, with reseller, admin, and warehouse routes that stay closed until sign-in
- Express `GET /api/v1/health`
- SQL migrations for the approved schema, RLS with no anon or authenticated policies, and the locked stock function
- Seed: roles and the permission codes in `docs/API.md`, one 72-hour reservation policy, tax settings for GB / GBP / £ / en-GB with VAT unregistered and price-entry mode empty
- `reservation_items.quantity_in_checkout`, so a checkout hold is distinct from quantity the 72-hour job may release

Checked: `npm run typecheck` passed. `npm run verify:schema` applied every migration. The API health route returned `database: not_configured` because no Supabase URL or service-role key is set. The home page loaded and reported the API reachable.

Not seeded, and not chosen in code: VAT rate, price-entry mode, checkout-hold minutes, delivery price, payment provider.

## Still open

BD-01, BD-02, BD-10, BD-12, BD-14, BD-16, BD-17, BD-18, BD-19, BD-20, BD-21, BD-22, BD-23, BD-24, and BD-25. Also open: the online payment provider, when the separate delivery charge is collected, and product returns, restock, and wholesale refunds.

## Phase 6

Shipped:

- `POST /pricing/quotes` returns the matching delivery charge and does not save it. No matching rule returns `NOT_CONFIGURED`. An explicit saved amount of 0 pence is free. VAT stays 0 while the business is unregistered.
- `POST /fulfillment-requests` locks a paid allocation, commits the whole remainder, and stores the reseller reference, recipient snapshot, and that delivery charge as quoted and unpaid. `delivery_collection_timing` stays null.
- A direct-to-customer request copies the reseller brand. Delivery to the reseller uses operational packaging and does not copy the brand.
- Reserved quantity and payment-hold quantity are not fulfillment stock. An unpaid purchase cannot be sent.
- The reseller desk has a Fulfillment page. It says when there is no paid stock and when no delivery method or rule is available.

Checked: `npm run typecheck` passed. `npm run verify:schema` applied all 14 migrations and still found no seeded delivery price, VAT rate, or checkout-hold minutes. API tests cover the quote, the recipient snapshot, the unpaid delivery charge, a rejected partial, and the fact that no customer user is created.

Not in this phase: delivery-rule administration, packing slips, shipment tracking, warehouse status changes, and fulfillment cancellation.

## Phase 7

Shipped:

- Admin → Delivery. A method and a price are saved only when an administrator enters them. `0` is an explicit free delivery. Ending a price stops it applying to a new request. A price already copied onto a request is not deleted.
- Failed-delivery prices can be saved. Saving one does not charge anyone.
- The parcel page shows the reseller brand, logo, recipient, item names, quantities, and the reseller order reference. It leaves out wholesale price, product codes, and the warehouse.
- A parcel to the reseller is an operational slip and does not use that brand.
- Warehouse → Tracking stores a tracking number on the shipment. Stock stays where it is.

Checked: parcel content is covered by a unit test. A reseller and a warehouse account are rejected from saving a delivery price. A reseller is rejected from recording tracking.

Not in this phase: paying for wholesale stock, moving a request through picking and dispatch, and charging a failed delivery. Those stay later.

## Next

Phase 8 is online wholesale payment. It stays closed until a payment provider and a hold duration are chosen. Do not invent either.
