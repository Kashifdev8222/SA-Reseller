# SA Reseller progress

Last updated: 3 December 2026. Phase 1 foundation is in the repository.

Current phase: **Phase 2 — Authentication and roles, built locally.** The live site stays on the Phase 1 deploy until this code is pushed. Sign-in, reseller registration, staff invitation, and permission checks are in the API and the site. A pending reseller can edit a profile and cannot reserve, purchase, or request fulfillment. BD-02 stays open: new accounts are stored as pending, and Supabase handles email confirmation when that project setting is on. VAT registration, price-entry mode, checkout-hold length, delivery prices, and the payment provider remain unset.

## Business model on record

SA Reseller supplies the catalog, warehouse, packing, and delivery. A reseller reserves or purchases that stock and sells it through their own channels. Fulfillment delivers to the reseller’s customer or to the reseller. The end customer is not a platform user.

## Phase status

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Discovery and architecture | Complete |
| 1 | Project foundation | Built. Hosted Supabase is not connected yet |
| 2 | Authentication and roles | Built locally. Not on the live site until the next push |
| 3 | Public website and catalog | Not started |
| 4 | Admin product and warehouse | Not started |
| 5 | Reseller dashboard, reservations, purchases | Not started |
| 6 | Fulfillment requests | Not started |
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

## Next

Phase 2 needs a Supabase project. Copy `.env.example` and fill `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`. Then email sign-in, the profile trigger already in the migration, and permission checks.
