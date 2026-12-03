# Functional requirements

Status: Phase 0, awaiting approval. This document records required behaviour. Items marked **Decision** are not rules yet. See [Decisions required before build](#decisions-required-before-build).

## Product statement

SA Reseller is the supplier and fulfillment provider.

The reseller is SA Reseller’s buyer and business partner. The reseller sells independently to their own customer. SA Reseller packs the goods and delivers them either to that customer or to the reseller.

```mermaid
flowchart LR
  catalog[SA Reseller catalog and warehouse]
  reseller[Reseller reserves or purchases]
  customer[Reseller sells to their own customer]
  fulfill[Reseller submits fulfillment]
  deliver[SA Reseller packs and delivers]
  catalog --> reseller --> customer --> fulfill --> deliver
```

The end customer does not register, does not get a dashboard, and does not pay SA Reseller through this platform unless a later approved policy says otherwise.

## Actors

| Actor | Relationship |
| --- | --- |
| Super Admin | Platform owner. Full access, including staff, catalog, money, and settings |
| Reseller | Registered platform customer. Buys and requests fulfillment. Does not edit the catalog |
| Warehouse staff | Operates assigned warehouse work: stock movements, pick, pack, dispatch, delivery updates, returns |
| End customer | Recipient only. Stored as delivery details on a fulfillment request. No login |

Additional staff roles must be addable later through permissions, without a schema change.

## In scope for the initial release

- Public marketing site and catalog browsing.
- Reseller registration, login, profile, and addresses.
- Admin-managed categories, brands, products, variants, and images.
- One operating warehouse at launch, with a data model that allows more.
- Inventory balances and an append-only movement ledger.
- Reservations and purchases as separate records.
- Stock allocations created from purchases.
- Fulfillment requests with the reseller’s order reference and the recipient’s address.
- Admin-configured delivery charges, including an explicit free delivery amount of 0 pence.
- Admin-configured failed-delivery charges, billed to the reseller.
- Warehouse packing as an operation, with no packing charge.
- Warehouse status progression through the statuses listed below.
- Shipments and tracking events.
- Online payment of the full wholesale purchase before stock allocation.
- Invoices and the reseller’s transaction history with SA Reseller.
- In-app notifications, audit log, and role-based access.
- Direct-to-customer delivery with reseller logo and branding, and delivery to the reseller.
- Customer-facing parcel content that omits wholesale price and internal financial or warehouse detail.

## Out of scope for the initial release

- A Customer role or customer storefront account.
- Reseller product uploads, vendor storefronts, or a multi-vendor marketplace.
- Commission, marketplace checkout, or automatic payout of the reseller’s retail takings.
- Collecting or recording how the reseller is paid by their own customer.
- A storage service, storage fees, or storage-duration tracking.
- Packing charges.
- A second currency, or USD as the transaction currency.
- Hardcoded delivery or failed-delivery prices.
- Microservices, MongoDB, or exposing the Supabase service-role key in the browser.
- Courier API, email/SMS/WhatsApp, Redis, and sockets, until their phases. The online payment provider is still unnamed.
- Guaranteed reseller profit. Suggested retail and margin are informational.

## Decided business rules

These come from the approved brief and do not need another decision:

1. SA Reseller staff create and maintain every catalog product.
2. Anyone may register as a reseller, subject to the approval setting once BD-02 is chosen.
3. A reservation is not a purchase.
4. A purchase is not a fulfillment request.
5. A fulfillment request is not itself a catalog sale to the end customer.
6. Available stock must never go negative under concurrent reservations or purchases.
7. Every stock change is written to the ledger.
8. Fulfillment statuses are exactly: Pending, Confirmed, Awaiting Payment, Ready for Picking, Picking, Picked, Packing, Packed, Ready for Dispatch, Dispatched, In Transit, Delivered, Failed Delivery, Returned, Cancelled.
9. The reseller sees the delivery charge, including a configured free amount of £0, before confirming fulfillment.
10. Direct-to-customer parcels carry the reseller’s logo and branding details. They omit the wholesale price, SA Reseller’s internal charges, and confidential warehouse detail. The reseller’s order reference is included.
11. The operating country is the United Kingdom. The only transaction currency is GBP (£). Amounts are stored as integer pence. Language, numbers, and dates use English (UK).
12. UK VAT registration, VAT number, and VAT rates remain settings. The business is not treated as VAT-registered, and no percentage or price-entry mode is active until an administrator configures it. Quotes and invoices store net, VAT, and gross in pence.
13. A reservation lasts exactly 72 hours. If it is not purchased before expiry, the reserved stock is released automatically. There is no reservation deposit.
14. The reseller pays the full wholesale purchase price online to SA Reseller before the purchase is confirmed and before stock is allocated.
15. SA Reseller does not offer a storage service. There is no storage fee and no storage-duration record.
16. There is no packing charge. Warehouse packing still happens.
17. Delivery fees are configured by an administrator. The administrator can set a fee or set delivery as free. A missing configuration is not treated as free.
18. The reseller is responsible for failed-delivery charges. The amount comes from an administrator-configured rule and is recorded against that reseller.
19. SA Reseller does not take part in how the reseller collects payment from their own customer. That payment happens outside the platform.

## Roles and permissions

Authorization is permission-based. The three launch roles are bundles of permissions.

| Capability | Super Admin | Reseller | Warehouse staff |
| --- | --- | --- | --- |
| Manage staff and permissions | Yes | No | No |
| Manage catalog | Yes | No | No |
| Browse catalog | Yes | Yes | Yes, as needed for operations |
| Adjust inventory | Yes | No | Yes, for assigned warehouses |
| Approve resellers and settings | Yes | No | No |
| Reserve, purchase, and request fulfillment | No | Yes, for own account | No |
| See own commercial records | Yes, all accounts | Own account only | No, unless BD-19 allows a limited view |
| Advance warehouse fulfillment status | Yes | No | Yes, for assigned warehouses |
| Configure fees, couriers, and settings | Yes | No | No |
| Record payments and invoices | Yes | Pay own charges | No |
| Reports | Yes | Own history | Operational queue |

Warehouse staff are assigned to one or more warehouses. A user may hold more than one role only if BD-24 allows it. Until then, the schema allows multiple roles and the product enforces one role.

## Public website

| ID | Requirement |
| --- | --- |
| PUB-01 | Home explains the three-party model, with a path to the catalog and to registration |
| PUB-02 | Catalog lists active products with image, name, category, brand, and availability presentation allowed by BD-01 |
| PUB-03 | Catalog supports search, category, brand, price, variant attributes that exist, and sort |
| PUB-04 | Product detail shows gallery, description, variants, and the commercial panel allowed for that visitor |
| PUB-05 | Category pages are first-class routes |
| PUB-06 | How it works and a dropshipping explanation match the decided workflow |
| PUB-07 | About, contact, terms, and privacy exist. Legal copy is supplied by the business, not invented |
| PUB-08 | Registration and login are available from the public header |
| PUB-09 | Layout works on a narrow phone and a desktop width |

Signed-in resellers who are allowed to trade see wholesale price, optional suggested retail, an informational margin, reservation eligibility, and purchase and fulfillment entry points.

## Catalog and warehouse setup

| ID | Requirement |
| --- | --- |
| CAT-01 | Products have name, SKU, category, brand, description, images, wholesale price, optional suggested retail, status, and packing notes |
| CAT-02 | Variants cover size, colour, model, or a single default variant when the product has no options |
| CAT-03 | Inventory is stored per variant per warehouse |
| CAT-04 | Only permitted staff can create, edit, archive, or change price and stock |
| CAT-05 | Images are stored in Supabase Storage and referenced by the database |
| CAT-06 | Warehouses have identity and address. Locations or bins can be added later without replacing the warehouse |
| CAT-07 | Receiving stock and corrections write ledger rows and update the balance in the same database transaction |
| CAT-08 | Archived products stay readable on historical orders |

## Reservations

| ID | Requirement |
| --- | --- |
| RES-01 | A reseller can reserve a variant quantity only when available stock is sufficient |
| RES-02 | The reservation stores status, timestamps, expiry, and the wholesale price at the time of reservation |
| RES-03 | Creating a reservation increases reserved quantity. It does not create a purchase, a payment, or an allocation |
| RES-04 | Expiry and cancellation release quantity that is still reserved. Quantity moved into an active checkout hold is not released by the 72-hour job |
| RES-05 | Every reservation expires 72 hours after it is created. There is no deposit and no per-reservation approval |
| RES-06 | Starting checkout from a reservation, inside one locked transaction, moves that quantity from the reservation hold to a payment hold. It does not allocate stock. If the reservation has already expired, checkout is rejected and the payment provider is not opened |
| RES-07 | If the payment hold ends without a verified full payment and the 72-hour reservation is still active, the quantity returns to the reservation. If the 72 hours have already ended, the quantity returns to available stock |

## Purchases

| ID | Requirement |
| --- | --- |
| PUR-01 | A reseller can purchase from free available stock or by converting a reservation |
| PUR-02 | The purchase stores line quantities, wholesale snapshots, and status |
| PUR-03 | Starting checkout creates a payment hold that reduces available stock for both direct purchases and reservation conversions. The purchase stays unconfirmed and unallocated |
| PUR-04 | The hold expires. Failed, cancelled, and expired checkouts release it. Two resellers cannot hold or pay for the same units |
| PUR-05 | A verified payment for the full wholesale total converts an active hold into an allocation in the same transaction. A successful payment whose hold has already been released does not allocate. Captured funds follow the refund path. An authorization that is not captured is voided |
| PUR-06 | Allocated units remain in `on_hand` until they leave the warehouse. That is inventory, not a storage service, and it has no storage fee or storage timer |
| PUR-07 | Purchase history is visible to the owning reseller and to admins |

## Fulfillment

| ID | Requirement |
| --- | --- |
| FUL-01 | A fulfillment request draws only from a paid stock allocation. It locks and commits that quantity. Reserved and payment-hold quantity cannot be fulfilled |
| FUL-02 | The request stores the reseller order reference, special instructions, and destination type: end customer or reseller address |
| FUL-03 | Recipient fields are name, phone, optional alternate phone, address lines, city, postal code, and delivery instructions. They are a snapshot, not a user account |
| FUL-04 | The reseller selects the delivery method. Packing is a warehouse activity and has no charge and no service choice |
| FUL-05 | The server saves the delivery quote and shows it, including £0 when delivery is configured as free, before the reseller confirms. The saved quote is independent of any wholesale payment |
| FUL-06 | Confirmation re-checks the committed allocation. It does not mark the delivery charge paid |
| FUL-07 | Staff can move a request through the allowed statuses and must record actor, time, and note |
| FUL-08 | Illegal status jumps are rejected |
| FUL-09 | Warehouse staff pick and pack as operations. They also record courier, tracking number, exceptions, damage, and failed delivery. Packing never creates a charge |
| FUL-10 | Cancellation releases the fulfillment commitment. Dispatch converts the commitment into fulfilled quantity, and reduces `on_hand` and allocated quantity together |
| FUL-11 | The reseller can see status, courier, tracking, dispatch time, delivery updates, failure reason, and return state for their own requests |
| FUL-12 | Partial fulfillment follows BD-10. Until that decision, the data model stores requested and fulfilled quantities, and the API rejects partials |
| FUL-13 | When delivery fails and a failed-delivery rule matches, the reseller is charged the snapshotted amount. When no rule matches, the failure is still recorded and no fee is created |

### Allowed fulfillment transitions

Operational sequence:

Pending → Confirmed → Ready for Picking → Picking → Picked → Packing → Packed → Ready for Dispatch → Dispatched → In Transit → Delivered

Branches:

- Before Dispatched → Cancelled, subject to BD-10.
- Dispatched or In Transit → Failed Delivery. A matching rule records the reseller’s charge. No matching rule records the failure with no fee.
- Failed Delivery or Delivered → Returned. Restock and any refund of the wholesale payment are not decided by the failed-delivery charge.

Awaiting Payment stays in the fulfillment status list for a future delivery-collection setting. It is not how a wholesale purchase is confirmed. Wholesale payment never marks the delivery charge paid. The saved delivery quote is shown before confirmation. `delivery_collection_timing` stays unset until you choose when that separate charge is collected.

Packing and Packed are warehouse operations. They do not create a charge.

Admins may correct a status with an audit reason. Warehouse staff use the forward path and the exception branches.

## Charges

| ID | Requirement |
| --- | --- |
| CHG-01 | The only charge-rule types are delivery and failed delivery. Packing is an operational warehouse activity and has no charge type |
| CHG-02 | Delivery and failed-delivery rules can vary by product, category, variant, quantity, weight, dimensions, warehouse, destination zone, and shipping method |
| CHG-03 | A confirmed delivery quote, and a recorded failed-delivery charge, store a snapshot. Later rule edits do not rewrite them |
| CHG-04 | Free delivery is an explicit configured amount of 0 pence. If no delivery rule matches, fulfillment cannot be confirmed. The system must not invent a price or treat a missing rule as free |
| CHG-05 | An authorized adjustment is a separate signed ledger entry with a staff actor and a reason. It is not a charge rule. BD-12 has not approved automatic discounts. An adjustment cannot be recorded as packing |

The informational margin is one total for the quantity on screen:

(suggested retail per unit − wholesale per unit) × quantity − the delivery quote for that same quantity and method

The delivery quote is subtracted once. It is not divided across units and then multiplied again. If suggested retail is missing, no estimate is shown. Packing is omitted because it is not charged. A failed-delivery charge is omitted because it does not exist until a delivery fails. The result is labelled as an estimate and is not an earning promise.

## Shipping and packing presentation

| ID | Requirement |
| --- | --- |
| SHP-01 | Couriers and shipping methods are admin-managed |
| SHP-02 | A shipment can carry a tracking number and many tracking events |
| SHP-03 | Direct-to-customer parcels use reseller branding. Delivery to the reseller uses operational packaging and does not require the customer-facing brand presentation |
| SHP-04 | The customer-facing parcel shows the reseller logo, brand name, branding details, recipient, item names and quantities, and the reseller order reference. It excludes wholesale price, internal charges, and confidential warehouse identity |
| SHP-05 | Courier API integration is deferred. Staff can enter tracking manually |

## Finance records

| ID | Requirement |
| --- | --- |
| FIN-01 | Product wholesale, delivery, failed delivery, adjustments, and VAT are separate invoice amounts in pence. There is no packing line |
| FIN-02 | Payments record amount in pence, currency `GBP`, status, and the purchase or failed-delivery charge they settle. A purchase payment covers the full wholesale total and is successful only when the online payment succeeds |
| FIN-03 | Payment events are append-only |
| FIN-04 | Resellers see their invoices, payments, and a transaction ledger |
| FIN-05 | Refunds are separate records linked to a payment or invoice |
| FIN-06 | The platform does not create a commission or seller-balance payout |

The platform has no COD feature and does not collect or record the end customer’s payment. A reseller may arrange COD, bank transfer, or any other method with their own customer outside SA Reseller. The platform does not see, validate, or settle that arrangement.

## Notifications, audit, reporting

| ID | Requirement |
| --- | --- |
| NTF-01 | In-app notifications cover reservation expiry, purchase status, payment requested, fulfillment status, and delivery outcome |
| NTF-02 | Email and SMS are adapters behind the same notification record, enabled only when BD-17 is approved |
| AUD-01 | Staff changes to catalog, stock, fees, roles, statuses, payments, and settings write an activity log |
| RPT-01 | Admin overview can report stock, open reservations, purchases, fulfillment queue, and recorded revenue |
| RPT-02 | Warehouse overview can report the queue by status |
| RPT-03 | Reseller overview can report own allocations, open fulfillments, and amounts due |

## Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-01 | TypeScript on the client and server |
| NFR-02 | Express is the business API. The browser never receives the service-role key |
| NFR-03 | Stock mutations run in one database transaction with a row lock |
| NFR-04 | Mutations that change stock or money accept an idempotency key |
| NFR-05 | Inputs are validated on the server |
| NFR-06 | Authorization is enforced on the server for every route |
| NFR-07 | PostgreSQL RLS denies direct table access by the anon and authenticated API roles in v1 |
| NFR-08 | Transaction money is stored as GBP pence (`bigint`) with currency code `GBP` and symbol `£`. Numbers and dates use English (UK) formatting. No other transaction currency is stored |
| NFR-09 | Personal data of recipients is visible only to the owning reseller, assigned warehouse staff, and admins |
| NFR-10 | Automated tests must cover authorization, illegal status changes, quote snapshots, and concurrent stock before release |

## Acceptance by phase

Each later phase is done only when its rows above are implemented, tested, and documented. Phase 1 does not start until this document and the decision list are approved. Decisions can be approved with a chosen option or with the recommendation stated in the next section.

## Decided business decisions

| ID | Status | Decision |
| --- | --- | --- |
| BD-01 | Open | What guests see for price and stock. Recommendation: suggested retail if set, and in stock or out of stock. Wholesale price, exact quantity, and margin require an active reseller |
| BD-02 | Open | Reseller approval. Recommendation: email verification, then admin approval before reserve, purchase, or fulfillment |
| BD-03 | Decided | United Kingdom. The only currency is GBP (£), stored as pence. English (UK) language, numbers, and dates. UK VAT registration, VAT number, and rates stay configurable. Registration, a VAT percentage, and inclusive or exclusive price entry are not assumed. Quotes and invoices store net, VAT, and gross in pence. No foreign-currency conversion is stored |
| BD-04 | Decided | A reservation lasts exactly 72 hours. Quantity still reserved at expiry is released. Quantity already in an active checkout hold follows the checkout lifecycle instead. No deposit |
| BD-13 | Decided | For a quantity, the estimate is (suggested retail per unit − wholesale per unit) × quantity − that quantity’s delivery quote, subtracted once. It excludes packing and failed-delivery charges |
| BD-05 | Decided | Fulfillment uses a paid allocation only. A reservation must be purchased, and that purchase must be paid in full online, before allocation |
| BD-06 | Decided | No storage feature, storage fee, or storage-duration tracking. Purchased units simply remain warehouse stock until fulfilled or otherwise released through a stock action |
| BD-07 | Decided | The reseller pays the full wholesale price online before purchase confirmation and stock allocation. The payment provider is not yet chosen |
| BD-08 | Decided | SA Reseller does not collect the end customer’s payment and has no COD feature. The reseller’s own collection method, including COD they arrange themselves, stays outside the platform |
| BD-09 | Decided for failed delivery | The reseller pays a failed-delivery charge when an admin rule matches. If no rule matches, the failure is recorded and no fee is invented. Product returns, restock, and wholesale refunds are not decided |
| BD-10 | Open | Cancellation and partial fulfillment. Recommendation: the reseller can cancel a reservation, an unpaid purchase, and a fulfillment that has not reached Picking. No partial fulfillment in v1 |
| BD-11 | Decided | No packing charge. One matching delivery rule applies. The administrator can set a price or £0 for free. Rules do not stack. No matching delivery rule blocks confirmation |
| BD-12 | Open | Reseller discounts. Recommendation: no automatic tiers. Staff may add an authorized adjustment with a reason |
| BD-14 | Open | Several allocation lines may go to one recipient. Recommendation: purchase and fulfillment stay two steps |
| BD-15 | Decided | Direct-to-customer parcels show the reseller logo, brand name, and branding details, plus the reseller order reference. They hide wholesale price and internal warehouse detail |
| BD-16 | Open | Couriers at launch. Recommendation: admin-defined couriers and methods, with staff entering the tracking number |
| BD-17 | Open | Notifications at launch. Recommendation: in-app only |
| BD-18 | Open | How long recipient personal data is kept. Recommendation: for the life of the fulfillment and invoice, until you set a shorter period |
| BD-19 | Open | Warehouse commercial visibility. Recommendation: product, quantity, packing notes, and destination only. No wholesale price or payment status |
| BD-20 | Open | Legal name, address, contact email, and brand colours for the public site and invoice footer. The platform name placeholder is “SA Reseller” |
| BD-21 | Open | Minimum order. Recommendation: no minimum in v1 |
| BD-22 | Open | Backorders. Recommendation: not allowed |
| BD-23 | Open | Low stock. Recommendation: an admin threshold that warns on the dashboard and does not change what can be bought |
| BD-24 | Open | Multiple roles on one user. Recommendation: one role per person in v1 |
| BD-25 | Open | How long a pending wholesale checkout holds stock. Recommendation: 30 minutes. The hold, its release, and its conversion are specified. The duration is not |

Open rows are recommendations, not rules. Phase 1 is complete. Later phases still leave these rows unset.

## Earlier currency note withdrawn

The USD transaction currency and the unused sterling conversion fields are withdrawn. GBP is the only transaction currency, so a VAT invoice does not need a second converted tax amount.
