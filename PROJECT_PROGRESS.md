# SA Reseller progress

Last updated: 4 December 2026.

Current phase: **Phase 6 is implemented locally.** An active reseller can request fulfillment of paid stock. The request stores their order reference, a recipient snapshot, and the delivery charge they were shown. It does not create a customer account, and it does not mark delivery paid. There is still no paid stock, because checkout cannot allocate until a payment provider and a hold duration are chosen. There is still no delivery price: if no delivery rule matches, the request cannot be confirmed, and a missing rule is not treated as free. Cancellation of a fulfillment request stays closed while BD-10 is open. Warehouse status changes, packing slips, and shipments are later phases.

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
| 7 | Packing, delivery, tracking | Not started |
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

## Next

Phase 7 is delivery rules, failed-delivery rules, the shipment record, and the reseller-branded parcel. Do not invent a delivery price while doing that. Checkout stays closed until a payment provider and a hold duration are chosen.
