# Database

Status: Phase 0 logical schema. SQL migrations are a Phase 1 deliverable, after this document is approved.

PostgreSQL via Supabase. Primary keys are UUIDs. Timestamps are `timestamptz`. Transaction money is `bigint` pence with currency code `GBP` and symbol `£`. The operating country is the United Kingdom. Display language, number grouping, and dates use English (UK). No other transaction currency is stored. Soft business removal uses status columns when a row is referenced by history.

## How the commercial records relate

A reseller never owns a catalog product record. They place a **reservation** or a **purchase** against a **variant** that is stocked in a **warehouse**.

A reservation only increases `reserved_quantity`. The goods stay platform stock.

A confirmed purchase creates a **stock allocation** and increases `allocated_quantity`. Those units are still physically `on_hand` until dispatch.

A **fulfillment request** consumes an allocation. It stores the reseller’s order reference and a **recipient snapshot** for either the reseller’s customer or the reseller’s own address. The recipient is not a user.

**Charges** are calculated from **charge rules** and copied onto the fulfillment as a snapshot. **Payments** and **invoices** settle the purchase, the fulfillment, or both. **Shipments** and tracking events hang off the fulfillment after dispatch.

```mermaid
erDiagram
  PROFILE ||--o| RESELLER_PROFILE : extends
  PROFILE ||--o{ USER_ROLE : assigned
  ROLE ||--o{ USER_ROLE : granted
  ROLE ||--o{ ROLE_PERMISSION : includes
  PERMISSION ||--o{ ROLE_PERMISSION : allows
  RESELLER_PROFILE ||--o{ RESELLER_ADDRESS : has
  PROFILE ||--o{ WAREHOUSE_ASSIGNMENT : works
  WAREHOUSE ||--o{ WAREHOUSE_ASSIGNMENT : staffed_by

  CATEGORY ||--o{ CATEGORY : parent
  BRAND ||--o{ PRODUCT : brands
  CATEGORY ||--o{ PRODUCT : classifies
  PRODUCT ||--|{ PRODUCT_VARIANT : offered_as
  PRODUCT ||--o{ PRODUCT_IMAGE : pictured
  PRODUCT_VARIANT ||--o{ VARIANT_OPTION_VALUE : described_by

  WAREHOUSE ||--o{ INVENTORY_BALANCE : holds
  PRODUCT_VARIANT ||--o{ INVENTORY_BALANCE : stocked
  INVENTORY_BALANCE ||--o{ INVENTORY_MOVEMENT : ledger

  RESELLER_PROFILE ||--o{ RESERVATION : places
  RESERVATION ||--|{ RESERVATION_ITEM : contains
  PRODUCT_VARIANT ||--o{ RESERVATION_ITEM : reserves
  WAREHOUSE ||--o{ RESERVATION_ITEM : held_at

  RESELLER_PROFILE ||--o{ PURCHASE : places
  PURCHASE ||--|{ PURCHASE_ITEM : contains
  RESERVATION_ITEM ||--o| PURCHASE_ITEM : converts_into
  PRODUCT_VARIANT ||--o{ PURCHASE_ITEM : buys
  PURCHASE_ITEM ||--o{ STOCK_ALLOCATION : allocates
  RESELLER_PROFILE ||--o{ STOCK_ALLOCATION : owns_right_to
  PRODUCT_VARIANT ||--o{ STOCK_ALLOCATION : commits
  WAREHOUSE ||--o{ STOCK_ALLOCATION : stored_at

  RESELLER_PROFILE ||--o{ FULFILLMENT_REQUEST : submits
  FULFILLMENT_REQUEST ||--|{ FULFILLMENT_ITEM : contains
  STOCK_ALLOCATION ||--o{ FULFILLMENT_ITEM : supplies
  FULFILLMENT_REQUEST ||--|| FULFILLMENT_RECIPIENT : delivers_to
  FULFILLMENT_REQUEST ||--o{ FULFILLMENT_CHARGE : priced
  CHARGE_RULE ||--o{ FULFILLMENT_CHARGE : snapshotted
  FULFILLMENT_REQUEST ||--o{ FULFILLMENT_STATUS_EVENT : history
  FULFILLMENT_REQUEST ||--o{ SHIPMENT : dispatched
  SHIPMENT ||--o{ SHIPMENT_EVENT : tracked
  COURIER ||--o{ SHIPMENT : carries

  PURCHASE ||--o{ PAYMENT : settled_by
  FULFILLMENT_REQUEST ||--o{ PAYMENT : settled_by
  PAYMENT ||--o{ PAYMENT_EVENT : history
  INVOICE ||--|{ INVOICE_LINE : itemizes
  PAYMENT ||--o{ INVOICE : may_settle
  FULFILLMENT_REQUEST ||--o{ RETURN_REQUEST : may_create
  RETURN_REQUEST ||--o{ REFUND : may_create
```

`FULFILLMENT_RECIPIENT` is delivery data. It does not reference `PROFILE`.

## Stock invariant

For each `inventory_balances` row:

```text
available = on_hand - reserved_quantity - payment_hold_quantity - allocated_quantity
on_hand >= 0
reserved_quantity >= 0
payment_hold_quantity >= 0
allocated_quantity >= 0
on_hand >= reserved_quantity + payment_hold_quantity + allocated_quantity
```

| Event | on_hand | reserved | payment hold | allocated |
| --- | --- | --- | --- | --- |
| Goods received | increases | unchanged | unchanged | unchanged |
| Reservation created | unchanged | increases | unchanged | unchanged |
| Reservation expired or cancelled, and not in checkout | unchanged | decreases | unchanged | unchanged |
| Checkout started from free stock | unchanged | unchanged | increases | unchanged |
| Checkout started from a reservation | unchanged | decreases | increases | unchanged |
| Checkout failed, cancelled, or expired while the 72-hour reservation is still active | unchanged | increases | decreases | unchanged |
| Checkout failed, cancelled, or expired with no live reservation | unchanged | unchanged | decreases | unchanged |
| Verified full payment while the payment hold is still active | unchanged | unchanged | decreases | increases |
| Dispatch | decreases | unchanged | unchanged | decreases |
| Return restocked to free stock | increases | unchanged | unchanged | unchanged |
| Damage write-off while still on hand | decreases | unchanged | unchanged | unchanged |

`reserved_quantity`, `payment_hold_quantity`, and `allocated_quantity` are disjoint subsets of `on_hand`. A payment hold is not an allocation and not a storage timer. Fulfillment cannot consume reserved or payment-hold quantity.

Paid allocations have their own commitment invariant, enforced on `stock_allocations` rather than on free available stock:

```text
quantity_committed + quantity_fulfilled + quantity_released <= quantity_allocated
```

Balance columns are updated only inside a database function that locks the balance row, inserts `inventory_movements`, and stores the resulting balances on that movement. Application code does not issue a bare `UPDATE` of those columns.

## Identity

### profiles

One row per Supabase `auth.users` id.

| Column | Notes |
| --- | --- |
| id | PK, equals `auth.users.id` |
| email | Copy for admin search. Auth remains the source of login |
| full_name | |
| phone | Nullable |
| status | `active`, `disabled` |
| created_at, updated_at | |

### roles, permissions, role_permissions, user_roles

| Table | Key columns |
| --- | --- |
| roles | `code` unique (`super_admin`, `reseller`, `warehouse_staff`), `name` |
| permissions | `code` unique |
| role_permissions | role_id, permission_id, unique pair |
| user_roles | profile_id, role_id, unique pair. BD-24 decides whether the API allows more than one |

Seed permissions are listed in `docs/API.md`.

### reseller_profiles

| Column | Notes |
| --- | --- |
| id | PK |
| profile_id | Unique FK |
| business_name | |
| contact_name | Same person as the account full name |
| phone | |
| website | Optional business website from registration |
| company_number | Optional UK company number from registration |
| status | `pending`, `active`, `suspended`, `rejected` |
| brand_name | Shown on direct-to-customer parcels |
| branding_details | Short branding text shown with the logo |
| logo_storage_path | Reseller logo in Supabase Storage |
| approved_at, approved_by | Nullable until BD-02 |
| notes | Admin only |

### reseller_addresses

Reseller destinations for “deliver to me”. Not end-customer addresses.

| Column | Notes |
| --- | --- |
| reseller_profile_id | FK |
| label, recipient_name, phone | |
| line1, line2, city, region, postal_code, country_code | |
| is_default | At most one default per reseller |

### warehouse_assignments

`profile_id`, `warehouse_id`, unique pair. Used to scope warehouse staff.

## Catalog

### categories

`parent_id` nullable self-FK, `name`, `slug` unique, `sort_order`, `is_active`.

### brands

`name`, `slug` unique, `is_active`.

### products

| Column | Notes |
| --- | --- |
| category_id, brand_id | FK |
| name, slug unique, description | |
| status | `draft`, `active`, `archived` |
| packing_notes | Operational note for warehouse staff. Not a charge, and not printed as an internal cost |
| created_by, updated_by | |

Wholesale price lives on the variant, because size or model can change the price.

### product_variants

| Column | Notes |
| --- | --- |
| product_id | FK |
| sku | Unique |
| name | Display name, or “Default” |
| wholesale_price_minor | Pence. Meaning depends on the configured price-entry mode: net when exclusive, gross when inclusive. The mode is unset until configured |
| currency_code | `GBP` |
| suggested_retail_minor | Nullable pence, same entry mode as the wholesale price |
| vat_rate_id | Nullable FK. Empty while no rate is configured |
| weight_grams, length_mm, width_mm, height_mm | Nullable inputs for future charge rules |
| status | `active`, `archived` |
| low_stock_threshold | Nullable warning only, BD-23 |
| reservation_eligible | Boolean, default true |

A product always has at least one variant so stock never points at a nullable variant.

### product_options, product_option_values, variant_option_values

Options such as Size and Colour. Empty for a default variant. Supports catalog filters without a separate column per attribute.

### product_images

`product_id`, optional `variant_id`, `storage_path`, `alt_text`, `sort_order`, `is_primary`.

## Warehouse and inventory

### warehouses

`code` unique, `name`, address fields, `is_active`, `is_default`. Launch data can contain one default warehouse. FKs already allow many.

### warehouse_locations

Optional bins. `warehouse_id`, `code`, `name`. Not required to receive stock in v1. The balance remains at warehouse plus variant.

### inventory_balances

Unique `(warehouse_id, variant_id)`.

| Column | Notes |
| --- | --- |
| on_hand | Physical units |
| reserved_quantity | Active 72-hour reservation holds that are not in checkout |
| payment_hold_quantity | Units held for an online wholesale checkout that is not yet paid, failed, cancelled, or expired |
| allocated_quantity | Paid purchase units not yet dispatched |
| updated_at | |

Check constraints implement the invariant above.

### inventory_movements

Append-only.

| Column | Notes |
| --- | --- |
| warehouse_id, variant_id | |
| movement_type | `receipt`, `adjustment`, `reservation_hold`, `reservation_release`, `payment_hold`, `payment_hold_release`, `payment_hold_to_allocation`, `allocation_release`, `dispatch`, `return_restock`, `write_off` |
| on_hand_delta, reserved_delta, payment_hold_delta, allocated_delta | Signed |
| on_hand_after, reserved_after, payment_hold_after, allocated_after | |
| reference_type, reference_id | Reservation item, purchase item, fulfillment, return, or manual |
| reason | Required for adjustment and write-off |
| actor_profile_id | |
| created_at | No `updated_at`. Corrections are new rows |

## Reservations

### reservations

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| status | `active`, `in_checkout`, `expired`, `cancelled`, `converted`, `partially_converted` |
| expires_at | Copied from the policy at creation |
| policy_snapshot | JSON of the rules in force, so later setting changes do not rewrite history |
| created_at, updated_at | |

### reservation_items

| Column | Notes |
| --- | --- |
| reservation_id, variant_id, warehouse_id | |
| quantity | |
| quantity_converted | |
| quantity_in_checkout | Units moved into a payment hold. The 72-hour release does not return these |
| wholesale_price_minor, currency_code | Pence snapshot. `currency_code` is `GBP` |
| net_amount_minor, vat_amount_minor, gross_amount_minor | Pence snapshot. VAT is 0 pence while registration is unconfirmed |
| expires_at | Created time plus exactly 72 hours |
| status | `active`, `in_checkout`, `expired`, `cancelled`, `converted` |

Unique active hold per reseller, variant, and warehouse is not required. Multiple rows are allowed. Expiry releases each item idempotently.

### reservation_policies

Versioned settings, not hardcoded durations.

| Column | Notes |
| --- | --- |
| is_enabled | Seeded true. Reservations are part of the decided model |
| duration_hours | Fixed at 72. The application rejects any other value |
| effective_from | |

The active policy is the 72-hour rule. The expiry function locks the reservation and the balance. It releases only quantity still in `reserved_quantity`. Quantity already moved into `payment_hold_quantity` is left for the checkout lifecycle. There is no deposit column.

## Purchases and allocations

### purchases

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| status | `awaiting_payment`, `confirmed`, `partially_fulfilled`, `fulfilled`, `cancelled`, `refund_required`, `refunded` |
| checkout_expires_at | When the payment hold ends. The length is BD-25 and is not seeded |
| currency_code | `GBP` |
| net_minor, vat_minor, gross_minor | Sum of line snapshots, in pence. `gross_minor` is the online amount that must be paid before confirmation |
| notes | |
| confirmed_at, cancelled_at | |

### purchase_items

| Column | Notes |
| --- | --- |
| purchase_id, variant_id, warehouse_id | |
| reservation_item_id | Nullable. Set when converted |
| quantity | |
| quantity_fulfilled | |
| wholesale_price_minor | Pence snapshot |
| net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor | Frozen with the purchase. Gross is the line payable in pence |

### stock_allocations

The only quantity fulfillment may consume.

| Column | Notes |
| --- | --- |
| reseller_profile_id, purchase_item_id | |
| variant_id, warehouse_id | |
| source | `direct_purchase`, `reservation_conversion` |
| quantity_allocated | Paid units |
| quantity_committed | Units on fulfillment requests that are not cancelled and not yet dispatched |
| quantity_fulfilled | Units dispatched |
| quantity_released | Paid units returned to available stock by an explicit release, not by a storage timer |
| status | `active`, `partially_fulfilled`, `fulfilled`, `released` |

`quantity_committed + quantity_fulfilled + quantity_released <= quantity_allocated`. Creating a fulfillment request locks this row. Cancellation decreases `quantity_committed`. Dispatch decreases `quantity_committed`, increases `quantity_fulfilled`, and decreases both `on_hand` and `allocated_quantity`.

### purchase_payment_holds

One active hold per purchase item during checkout.

| Column | Notes |
| --- | --- |
| purchase_item_id | Unique while active |
| reservation_item_id | Nullable. Set when checkout started from a reservation |
| variant_id, warehouse_id | |
| quantity | |
| status | `active`, `converted`, `released`, `expired` |
| expires_at | Same instant as the purchase `checkout_expires_at` |
| release_reason | `payment_failed`, `cancelled`, `expired`, `reservation_lost` |

Purchased goods remaining in the warehouse are this table plus `allocated_quantity`. There is no storage-fee column, storage-duration column, or storage expiry.

## Fulfillment

### fulfillment_requests

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| reseller_order_reference | Reseller’s own order number |
| destination_type | `end_customer`, `reseller_address` |
| reseller_address_id | Required when destination is the reseller |
| packaging_mode | `reseller_branded` for `end_customer`. `operational` for delivery to the reseller |
| brand_name_snapshot, branding_details_snapshot, logo_storage_path_snapshot | Copied from the reseller profile for a direct-to-customer parcel |
| special_instructions | Internal operational note. Not printed as a wholesale or warehouse cost |
| status | The 15 statuses in the requirements |
| currency_code | `GBP` |
| delivery_net_minor, adjustment_net_minor | Delivery is the saved quote, in pence. There is no packing total. `adjustment_net_minor` sums authorized adjustment rows only |
| delivery_collection_timing | Copied from the unset platform setting at creation. Null means collection timing is not decided. Wholesale payment does not set this or mark delivery paid |
| delivery_payment_status | `unconfigured`, `quoted_unpaid`, or `paid`. Confirmation leaves it `quoted_unpaid` until a collection rule exists and a separate delivery payment succeeds |
| vat_minor, grand_gross_minor | VAT is 0 pence while registration is unconfirmed. Grand total is the gross amount shown before confirmation, in pence |
| submitted_at, confirmed_at | |

### fulfillment_items

| Column | Notes |
| --- | --- |
| fulfillment_request_id | |
| stock_allocation_id | FK. Not a reservation item |
| variant_id | Denormalized for history |
| quantity | |
| product_name_snapshot, sku_snapshot, variant_name_snapshot | |
| wholesale_net_minor, vat_amount_minor, wholesale_gross_minor | Kept for the reseller invoice. Omitted from the customer-facing parcel |

### fulfillment_recipients

One row per request. Snapshot copied from the form or from a reseller address at submission.

| Column | Notes |
| --- | --- |
| fulfillment_request_id | Unique |
| recipient_name | |
| phone, phone_alt | |
| line1, line2, city, region, postal_code, country_code | |
| delivery_instructions | |

No FK to a customer table.

### fulfillment_status_events

`from_status`, `to_status`, `actor_profile_id`, `note`, `created_at`. Append-only.

### fulfillment_charges

| Column | Notes |
| --- | --- |
| fulfillment_request_id | |
| charge_type | `delivery` or `failed_delivery` only |
| charge_status | For delivery: `quoted`. For failed delivery: `charged` or `not_configured` |
| charge_rule_id | Nullable if the rule is later removed |
| description | |
| net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor | Pence snapshot |
| snapshot | JSON of the matched rule, price-entry mode, and VAT settings |

## Shipping configuration and execution

### couriers

`name`, `code`, `is_active`, `tracking_url_template` nullable.

### shipping_methods

`courier_id` nullable, `code`, `name`, `is_active`. A method can exist before a courier is assigned at dispatch.

### shipping_zones, shipping_zone_regions

Zone has a name. Region rows store country code and optional postal pattern. Used by delivery and failed-delivery rules. An empty zone does not mean delivery is free.

### shipments

| Column | Notes |
| --- | --- |
| fulfillment_request_id | |
| courier_id, shipping_method_id | |
| tracking_number | |
| status | `ready`, `dispatched`, `in_transit`, `delivered`, `failed`, `returned` |
| dispatched_at, delivered_at | |
| failure_reason | |

### shipment_events

`shipment_id`, `status`, `description`, `happened_at`, `actor_profile_id`, `source` (`staff`, later `courier_api`).

## Charge configuration

### charge_definitions

`code`, `name`, `charge_type` (`delivery` or `failed_delivery`), `is_active`, `currency_code`. `currency_code` is `GBP`. There is no packing charge definition.

### charge_rules

| Column | Notes |
| --- | --- |
| charge_definition_id | |
| priority | Highest matching priority wins. Delivery rules do not stack. Failed-delivery rules do not stack |
| product_id, category_id, variant_id | All nullable |
| warehouse_id, shipping_method_id, shipping_zone_id | Nullable |
| min_quantity, max_quantity | Nullable |
| min_weight_grams, max_weight_grams | Nullable |
| calculation | `flat`, `per_unit`, `per_kg` |
| amount_minor | Pence. `0` is an explicit free delivery or a zero failed-delivery rule |
| vat_rate_id | Nullable |
| effective_from, effective_to | |

A delivery amount of 0 pence is valid only when an administrator saves that rule. If no delivery rule matches, fulfillment confirmation returns `NOT_CONFIGURED`.

If delivery has already failed and no failed-delivery rule matches, the shipment still becomes `failed` and the failure reason is stored. The charge row is stored with `charge_status` `not_configured` and no amount. No zero fee and no substitute fee is created. Staff can later configure a rule for future failures, or record an authorized adjustment for this failure. Packing is never one of those charges.

### adjustments

Authorized staff adjustments are not charge rules and are not packing charges. BD-12 has not approved automatic discounts.

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| purchase_id or fulfillment_request_id | One link required |
| amount_minor | Signed pence |
| reason | Required |
| actor_profile_id | Required |
| created_at | |

No commercial prices are seeded.

### charge_rule_tiers

Used only if a later decision adds tiered calculation. Current calculations are flat, per unit, or per kilogram.

## UK VAT configuration

BD-03 sets the operating country to the United Kingdom and the only transaction currency to GBP. It does not confirm VAT registration, a VAT percentage, or a price-entry mode. Because invoices are already in GBP, there is no sterling conversion table and no exchange rate.

### tax_settings

One current row for the platform.

| Column | Notes |
| --- | --- |
| country_code | `GB` |
| currency_code | `GBP` |
| currency_symbol | `£` |
| locale | `en-GB` |
| vat_registered | Boolean. Stays false until an administrator confirms registration |
| vat_number | Nullable. Required only when `vat_registered` is true |
| price_entry_mode | `exclusive` or `inclusive`. Nullable until an administrator chooses it |
| updated_by, updated_at | |

Prices cannot be published while `price_entry_mode` is unset. The API returns `NOT_CONFIGURED` rather than choosing a mode.

### vat_rates

Admin-managed UK rate definitions. No rate is seeded as active.

| Column | Notes |
| --- | --- |
| code | For example a label such as standard, reduced, zero, or exempt. The code is data |
| name | |
| rate_bps | Basis points. 2000 would mean 20.00%. Stored only when an administrator enters it |
| is_active | |
| effective_from, effective_to | |

Catalog variants and charge rules may point at a rate. While `vat_registered` is false, calculation writes VAT of 0 pence. Net and gross are both persisted in pence.

Historical quotes, purchase lines, fulfillment charges, and invoice lines copy `vat_rate_bps`, `vat_amount_minor`, `net_amount_minor`, and `gross_amount_minor` at confirmation time. Those amounts are pence.

## Payments and invoices

### payments

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| purchase_id | Nullable. A purchase payment must equal that purchase’s `gross_minor` |
| fulfillment_request_id | Nullable. Used for a failed-delivery charge when that charge is linked to the fulfillment |
| amount_minor, currency_code | Pence. `currency_code` is `GBP` |
| status | `pending`, `paid`, `failed`, `cancelled`, `partially_refunded`, `refunded` |
| provider_code | Nullable until the online provider is chosen. Not a bank-transfer assumption |
| provider_reference | The provider’s payment identifier once a payment exists |
| paid_at | |

A purchase row is confirmed and its allocation is written only when a `paid` payment covers the full wholesale gross amount. Staff cannot confirm a purchase by marking a transfer paid.

### payment_events

Append-only status and note history, with actor. Online provider callbacks append events. They do not allocate stock unless the payment is `paid` and covers the full wholesale total.

### invoices

| Column | Notes |
| --- | --- |
| reseller_profile_id | |
| number | Unique generated sequence. The visible format still waits on the legal entity details in BD-20 |
| status | `issued`, `paid`, `void`, `partially_refunded` |
| purchase_id, fulfillment_request_id | Nullable links |
| currency_code | `GBP` |
| net_minor, vat_minor, gross_minor | Pence. VAT is 0 pence and the VAT number is omitted while `vat_registered` is false. The three amounts are still stored |
| price_entry_mode | Snapshot of `exclusive` or `inclusive` |
| vat_registered_snapshot, vat_number_snapshot | Copied from tax settings at issue time |
| issued_at, due_at | |
| bill_to_snapshot | JSON copied from the reseller profile |

### invoice_lines

`line_type` (`product`, `delivery`, `failed_delivery`, `adjustment`, `vat`), `description`, `quantity`, `unit_net_minor`, `vat_rate_bps`, `vat_amount_minor`, `line_gross_minor`, `reference_type`, `reference_id`. `delivery` and `failed_delivery` come only from charge rules of those two types. `adjustment` comes only from the `adjustments` table, which is a staff-authorized signed amount with a reason. It is not a charge rule and cannot be used as a packing charge. Line amounts are pence. A VAT summary line may repeat the total VAT in pence and is omitted when the snapshot says the business was not VAT-registered.

### reseller_transactions

A statement row for the reseller ledger with RA Reseller: `reseller_profile_id`, `occurred_at`, `entry_type` (`invoice`, `payment`, `refund`, `adjustment`), `amount_minor` signed pence, `balance_after_minor`, `currency_code` `GBP`, `reference_type`, `reference_id`. Written in the same transaction as the financial event.

This ledger is not a record of what the reseller’s own customer paid.

### return_requests, return_items, refunds

| Table | Purpose |
| --- | --- |
| return_requests | `fulfillment_request_id`, `status` (`requested`, `received`, `rejected`, `completed`), `reason`, `outcome` (`restock`, `write_off`, `hold`) |
| return_items | variant, quantity, condition note |
| refunds | `payment_id` or `invoice_id`, `amount_minor` in pence, `status`, `reason`, `actor_profile_id` |

Failed-delivery charges are not stored in `return_requests`. They are `fulfillment_charges` of type `failed_delivery`. Restock and wholesale refunds stay unused until that policy is decided. The tables exist so a later decision does not rewrite the failed-delivery charge.

## Platform support

### notifications

`profile_id`, `type`, `title`, `body`, `reference_type`, `reference_id`, `read_at`, `created_at`. Channel is in-app. A nullable `email_status` can be added when BD-17 enables email, without using this table as a second workflow engine.

### platform_settings

`key` primary key, `value` JSON, `updated_by`, `updated_at`.

| Key | Decision |
| --- | --- |
| `public_catalog_price_mode` | BD-01. Still unset |
| `reseller_approval_required` | BD-02. Still unset |
| `operating_country` | BD-03. Value `GB` |
| `currency_code` | BD-03. Value `GBP` |
| `currency_symbol` | BD-03. Value `£` |
| `locale` | BD-03. Value `en-GB` |
| `reservation_hours` | BD-04. One seeded policy value, `72`. Not editable |
| `checkout_hold_minutes` | BD-25. Temporary value 30 until it is confirmed |
| `delivery_collection_timing` | Unset. Allowed future values are `before_fulfillment_confirmation`, `before_dispatch`, `after_outcome`, and `invoiced_separately`. Null does not mean the delivery fee was paid with the wholesale purchase |
| `legal_entity` | BD-20. Still unset |
| `cancellation_policy` | BD-10. Still unset |
| `discount_policy` | BD-12. Still unset |
| `notification_channels` | BD-17. Still unset. Notices are in-app only |
| `recipient_retention` | BD-18. Still unset |

There is no `storage_policy`, `cod_enabled`, packing-charge key, or exchange-rate key. Reseller branding is stored on `reseller_profiles`, not as a neutral sender name.

### activity_logs

`actor_profile_id`, `action`, `entity_type`, `entity_id`, `before` JSON, `after` JSON, `ip`, `request_id`, `created_at`.

### idempotency_keys

`profile_id`, `route`, `key`, `request_hash`, `response_status`, `response_body`, `created_at`. Unique `(profile_id, route, key)`.

## Indexes and constraints

- Unique SKU, product slug, category slug, brand slug, invoice number.
- Unique inventory balance per warehouse and variant.
- Foreign keys on every relationship in the diagram, `ON DELETE RESTRICT` for commercial history.
- Indexes on reseller foreign keys, fulfillment status, reservation `expires_at` where status is active, payment status, and shipment tracking number.
- GIN full-text index on product name, brand, SKU, and description in Phase 3.
- Check constraints on quantities and on the stock invariant.
- `fulfillment_items.quantity` must be positive and not exceed the allocation remaining at confirmation time. That check is transactional, not only a static check constraint.

## Row Level Security

- Enable RLS on every business table.
- Grant the API schema usage to `service_role` only for these tables.
- Do not add anon or authenticated policies in v1.
- Supabase Auth and Storage policies are separate. Storage: public read of product images that belong to `active` products; writes only through the API using the service role, or a storage policy restricted to staff. The Phase 1 migration will pick the service-role upload path so image writes use the same permission checks as catalog edits.

Reseller isolation is therefore an API rule plus the absence of a direct client query path. A leaked anon key cannot read recipient addresses.

## Migration order in Phase 1

1. Extensions and helper functions (`set_updated_at`).
2. Identity and permissions.
3. Catalog.
4. Warehouses, balances, movements, and the locked stock function.
5. Reservations, purchases, allocations.
6. Charge configuration, fulfillment, recipients, shipments.
7. Tax settings, VAT rates, payments, invoices, transactions, returns. Seed `tax_settings` with country `GB`, currency `GBP`, symbol `£`, locale `en-GB`, `vat_registered` false, and no VAT number or price-entry mode. Seed no VAT rate and no exchange rate.
8. Notifications, settings, audit, idempotency.
9. RLS enablement and grants.
10. Seed roles and permissions. Seed exactly one `reservation_policies` row with `duration_hours` 72. Do not seed a second duration, a checkout-hold length, a delivery price, or a VAT percentage.

Seed catalog products are optional development fixtures and are not production data.
