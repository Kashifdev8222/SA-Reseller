# Reference analysis

Phase 0 review of the saved site captures in `reference-sites/`. These sites are design and interaction references only. SA Reseller does not copy their branding, logos, assets, copy, colour system, or code.

Neither reference is a centralized dropshipping fulfillment platform. Patterns below are adapted only where they help a reseller browse a catalog SA Reseller owns.

## Sources inspected

| Source | Capture | What was reviewed |
| --- | --- | --- |
| Vinted UK | `reference-sites/vinted-reference/` | Home, catalogue and category grids, item page shell, how-it-works, professional-seller page, registration entry, header and footer |
| Zorwix Clearance | `reference-sites/zorwix-reference/` | Home, shop and category grids, product detail, basket, join and sign-in, about, contact, terms, privacy, returns, conditions, pallet/reseller band |

Vinted item pages in the capture are mostly client-rendered shells. Catalogue grids, filters, and marketing pages are present in the HTML. Zorwix pages are server-rendered and show the full layout.

## Vinted — catalogue marketplace

Vinted is a peer-to-peer marketplace. Members list their own items, buyers pay through Vinted, and Vinted adds a buyer protection fee. That commercial model is out of scope for SA Reseller.

Useful interaction patterns:

- **Header.** Logo, persistent search, sign-in, and a primary action. Category links sit in a second row: Women, Men, Designer, Kids, Home, Electronics, Books & Media, Hobbies & collectables, Sports.
- **Catalogue.** A responsive product grid. Each card has an image, a save control, title, subtitle, price, and a short fee note (“service fee included”). Cards link to a detail page.
- **Filters.** Horizontal triggers for category, size, brand, condition, colour, pattern, price, material, and sort. Applied filters appear as removable chips, with a reset action. Category pages add a subcategory strip.
- **Detail.** Multi-image gallery, separate mobile and desktop action areas, and a favourite control. The saved HTML does not include a usable admin or order dashboard.
- **How it works.** Two short step sequences (sell, then buy), then a trust block. Footer groups company, discovery, help, and legal links.
- **Registration.** A choice of email or Google, then account creation. Vinted Pro is a separate business-seller registration with company details. That is still a marketplace seller who uploads products, so it is not the SA Reseller reseller role.
- **Responsive behaviour.** Search and category navigation remain available on small screens. Product photography is the dominant card content.

Patterns to leave behind: member-to-member listings, “sell now”, buyer protection fees, favourites as a social signal, image search, and any payout to a seller.

## Zorwix — single-warehouse clearance shop

Zorwix sells its own clearance stock from one warehouse. Customers browse, add to a basket, and check out. A marketing section invites resellers to list Zorwix items on their own channels, with spend-based discounts. The captured site does not include a reseller dashboard, reservation flow, fulfillment request, or warehouse console.

Useful interaction patterns:

- **Frame.** Skip link, announcement bar, dark header, search, icon actions with text labels from 768px up, and a category bar that becomes a menu below 768px. A second category row holds the overflow.
- **Home.** Hero with one primary action, a trust strip, themed product rows with “see all” links, a category grid with counts, and a plain-language explanation block.
- **Catalogue.** Result count, sort, and filter selects (discount, price, condition). Product grid is 2 columns by default, 3 from 640px, and 4 from 1024px. Cards show brand, title, condition, current price, crossed-out RRP, saving, availability, and category.
- **Detail.** Breadcrumb, two-column layout from 1024px (gallery and purchase panel), thumbnail gallery with responsive `srcset`, item number, price, stock line, one primary action, condition explanation, specification list, questions, and related products.
- **Account.** Join page splits a short explanation from a small form: optional name, email, password of at least 10 characters, and a link to sign in.
- **Basket and trust.** Basket is a first-class page. Delivery, returns, and company identity are repeated near the decision, not only in the footer.
- **Content pages.** About, contact, delivery, returns, conditions, terms, and privacy are short prose pages with breadcrumbs.
- **Reseller marketing.** “Sell online without holding stock” explains that the shop stores and posts items the reseller sells elsewhere. Tiered discounts (15%, 20%, 25%) are Zorwix commercial policy and are not adopted.

Zorwix colour tokens (obsidian header, blue action, amber clearance) stay in the reference. SA Reseller needs its own visual system in Phase 1.

## What SA Reseller should adapt

| Pattern | Use on SA Reseller |
| --- | --- |
| Search in the header, with a separate mobile field | Public catalog and reseller catalog |
| Category navigation that wraps on desktop and collapses on small screens | Public and reseller catalog |
| Image-led product grid, brand, title, price, availability | Catalog cards |
| Filters for category, brand, price, and sort, plus removable chips | Catalog. Size, colour, and other variant attributes when the catalog needs them |
| Breadcrumb, gallery, and a sticky decision panel | Product detail |
| Primary actions named for the business | Signed-in resellers see **Reserve** and **Purchase**, then **Request fulfillment**. Guests see **Create a reseller account** |
| Step-based “How it works” | Platform → reseller → reseller’s customer, including packing and delivery charges |
| Trust content next to money decisions | Wholesale price, packing, delivery, and the payable total before confirmation |
| Split registration layout | Reseller registration and login |
| Dashboard navigation | Original. The references do not provide an admin or warehouse console |

Breakpoints worth matching as behaviour, not as copied CSS: stack on narrow screens, 3-up catalog around 640px, 4-up and a two-column product page around 1024px, desktop search from 1024px. Touch targets stay at least 44px. Honour `prefers-reduced-motion`.

## What SA Reseller must not inherit

- Vendors uploading products, peer-to-peer checkout, or a buyer protection fee.
- A basket that charges the reseller’s end customer.
- Condition grades, auction RRP savings, pallet manifests, or loyalty tiers.
- A separate end-customer account.
- Proprietary names, photography, icons, or stylesheets from either capture.

The product detail decision panel is the main functional translation. Where Zorwix says “Add to basket” and Vinted says “Buy”, SA Reseller shows wholesale price, optional suggested retail, an informational margin, stock that can still be reserved or purchased, and the path into fulfillment after the reseller has an allocation.
