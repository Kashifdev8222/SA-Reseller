# SA Reseller progress

Last updated: 4 December 2026.

Current phase: **Stripe checkout is wired, with a 30-minute hold and UK tracked delivery.** No delivery price is stored. Stripe keys stay off the site until they are added on Render. Confirm or change the provider, the hold, and the courier tonight.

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
| 8 | Wholesale payment, invoices, adjustments | Built. Stripe Checkout holds stock for 30 minutes and allocates only after a verified full payment. UK tracked is available. A delivery price is still entered by an admin |
| 9 | Warehouse operations | Built. Status moves one step at a time. Dispatch reduces stock. A failed delivery charges only when a price is saved. Cancellation stays closed |
| 10 | Notifications and reporting | Built. In-app notices stay on the signed-in account. Admin, warehouse, and reseller overviews stay in their own scope. Email and SMS stay off |
| 11 | Testing and security | Built. The release checks cover stock limits, unpaid allocation, delivery quotes, failed delivery, parcels, and status jumps. Cancellation stays closed, so it does not release stock |
| 12 | Deployment | Built as a runbook. The live host is Render with HTTPS. Secrets stay off git. A later VPS and Nginx move is written down and is not a second live site |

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

## Phase 8

Shipped:

- The database confirms a purchase only when a verified payment matches the full wholesale total and the checkout hold is still active. That writes the allocation, a product invoice with VAT at 0, and the reseller ledger.
- A captured payment after the hold has ended does not allocate. It stores a refund in `required`. An authorization that was not captured is voided and stores no refund.
- Repeating the same provider reference does not allocate twice.
- A delivery quote already saved on a fulfillment request stays unpaid when the wholesale payment succeeds.
- Admin → Adjustments records a signed amount and a reason on a purchase or a fulfillment request. The invoice line is an adjustment. It does not confirm payment and it is not a packing charge.
- Reseller → Statement lists invoices, payments, and the ledger. It is empty until a verified payment exists.
- `POST /payments/checkout` opens Stripe after the 30-minute hold is saved. Without the Stripe secret key it stays `NOT_CONFIGURED` and holds nothing.
- Stripe’s signed webhook allocates a paid checkout, refunds a payment that arrives after the hold, and releases stock when checkout expires or fails.
- UK tracked (Royal Mail) is available. No delivery price is stored.

Checked: the payment rules are covered by a database test. A checkout hold moves stock and a release puts it back. A reseller cannot record a staff adjustment. An unsigned provider event cannot allocate.

## Phase 9

Shipped:

- Warehouse → Queue moves a request one allowed step at a time. A jump is rejected. A note is required.
- Dispatch reduces the warehouse quantity and the allocated quantity together, and marks that quantity fulfilled.
- Failed delivery charges the reseller only when a failed-delivery price matches. With no price, the failure is saved and no invoice is written. The delivery quote stays unpaid.
- Returned records the status and does not put the stock back.
- Cancellation is still closed.

## Phase 10

Shipped:

- Notices for a reservation ending, a purchase status, a payment request, a fulfillment status, and a delivery outcome. Each person sees only their own. Email and text messages are not sent.
- Admin overview: stock, open reservations, purchases, the fulfillment queue, and recorded revenue.
- Warehouse overview: the queue by status for the assigned warehouses. An administrator sees every warehouse.
- Reseller overview: own paid stock, open sends, and the amount due to SA Reseller.
- Staff activity for stock, fees, statuses, and adjustments.

## Phase 11

Shipped:

- A guest catalog card shows suggested retail and in stock or out of stock. It leaves out the wholesale price, the exact quantity, and packing notes.
- A second reservation or checkout stops when the stock is already held.
- A checkout replay does not hold the same units twice.
- A reservation that has ended releases stock that is still reserved and leaves stock that is in checkout.
- A warehouse with no assignment does not receive another warehouse’s fulfillment ids.
- A reseller cannot open the admin report, the warehouse report, or the activity log.

Cancellation of a fulfillment stays closed because that decision is still open. The status change is rejected and the committed stock stays committed.

## Phase 12

Shipped in `docs/RUNBOOK.md`:

- The live host, the health check, the request log, the environment names, and the Supabase backups.
- How the same build would sit behind Nginx and HTTPS later.
- Secrets stay out of git.

## Next

The build phases in the plan are in the repository. The full walk-through of the site, from the public pages through to the warehouse queue, is the testing pass. Add the Stripe secret and webhook secret on Render, and save a delivery price in Admin before a parcel can be confirmed.
