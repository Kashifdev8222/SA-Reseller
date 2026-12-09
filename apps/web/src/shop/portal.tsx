import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "./router";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Box,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  PackageCheck,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { PasswordInput } from "./password-field";
import {
  nav,
  products,
  orders,
  money,
  type Role,
} from "./platform";
import {
  Brand,
  PageLink,
  ProductCard,
  Status,
  Empty,
  SectionTitle,
} from "./primitives";
import { SearchField } from "./public-shell";
import { Catalogue } from "./catalogue";
import { ProductDetail } from "./public-pages";
import { FulfilmentWizard } from "./fulfilment";
import { apiFetch } from "../lib/api";
import { allowsPortal, homeFor } from "./account";
import {
  titleStatus,
  ukDate,
  useRecords,
  type AdminReport,
  type AllocationRow,
  type BalanceRow,
  type FulfillmentRow,
  type PurchaseRow,
  type ResellerReport,
  type ResellerRow,
  type ReservationRow,
} from "./records";
import { useLiveCatalog } from "./live";
import { useAccount } from "./account";
import { getBrowserSupabase } from "../lib/supabase";
const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  products: Package,
  clock: Clock,
  cart: ShoppingCart,
  inventory: Box,
  box: PackageCheck,
  truck: Truck,
  wallet: Wallet,
  users: Users,
  pin: MapPin,
  bell: Bell,
  settings: Settings,
  help: CircleHelp,
  warehouse: Warehouse,
  chart: ChartNoAxesCombined,
};
export function Portal({ role, section = "" }: { role: Role; section?: string }) {
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const { ready, account } = useAccount();
  useEffect(() => {
    if (!ready) return;
    if (!account) {
      navigate({ to: "/login" });
      return;
    }
    if (!allowsPortal(role, account)) {
      const next = homeFor(account);
      if (next === "/admin" || next === "/reseller" || next === "/warehouse") navigate({ to: next });
    }
  }, [ready, account, role, navigate]);
  if (!ready || !account) {
    return (
      <div className="container public-content">
        <h1>Checking your account…</h1>
      </div>
    );
  }
  const title =
    nav[role].find((n) => n.section === section)?.label ??
    (section === "create-fulfilment"
      ? "Create fulfilment request"
      : section === "add-product"
        ? "Add product"
        : section === "product"
          ? "Product"
          : "Order details");
  return (
    <div className="portal">
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <Brand />
          <div className="portal-label">{role.toUpperCase()} PORTAL</div>
        </div>
        <nav className="side-nav">
          {nav[role].map((n) => {
            const Icon = icons[n.icon] ?? Box;
            return (
              <div key={n.section}>
                {"group" in n && <div className="nav-group">{n.group}</div>}
                  <Link
                  to={n.path}
                  className={`side-link ${section === n.section || (section === "product" && n.section === "catalogue") ? "active" : ""}`}
                  onClick={() => setMenu(false)}
                >
                  <Icon />
                  {n.label}
                </Link>
              </div>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user">
            <span className="avatar">
              {(account.fullName || account.email).slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{account.fullName || account.email}</strong>
              <small>
                {account.reseller?.businessName ??
                  (role === "admin" ? "Platform administrator" : "Warehouse team")}
              </small>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Exit portal"
              onClick={() => {
                void getBrowserSupabase()?.auth.signOut();
                navigate({ to: "/login" });
              }}
            >
              <LogOut size={15} />
            </Button>
          </div>
        </div>
      </aside>
      <div className="portal-main">
        <header className="portal-top">
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label="Toggle sidebar"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </Button>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search products, orders and more…"
          />
          <div className="top-actions">
            {(() => {
              const portals = [
                account.permissions.includes("admin.access")
                  ? { value: "admin", label: "Admin portal" }
                  : null,
                account.reseller ? { value: "reseller", label: "Reseller portal" } : null,
                account.permissions.includes("warehouse.access") || account.permissions.includes("admin.access")
                  ? { value: "warehouse", label: "Warehouse portal" }
                  : null,
              ].filter((item): item is { value: string; label: string } => Boolean(item));
              if (portals.length < 2) return null;
              return (
                <select
                  aria-label="Switch portal"
                  className="role-select"
                  value={role}
                  onChange={(event) => navigate({ to: `/${event.target.value}` })}
                >
                  {portals.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              );
            })()}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() => navigate({ to: `/${role}/notifications` })}
            >
              <Bell size={18} />
            </Button>
            <span className="avatar">
              {(account.fullName || account.email).slice(0, 2).toUpperCase()}
            </span>
          </div>
        </header>
        <main className="portal-body">
          <div className="portal-crumb">
            {role === "reseller" ? "Reseller" : role === "admin" ? "Administration" : "Warehouse"}
            <ChevronRight size={11} />
            {title}
          </div>
          {section === "product" ? null : <div className="portal-title">
            <div>
              <h1>
                {section
                  ? title
                  : role === "reseller"
                    ? `Hello, ${(account.fullName || "there").split(" ")[0]}`
                    : role === "admin"
                      ? "Your business at a glance."
                      : "Let’s get orders moving."}
              </h1>
              <p>
                {section
                  ? "Manage your " + title.toLowerCase() + " in one place."
                  : role === "reseller"
                    ? "Here’s what’s happening with your business today."
                    : role === "admin"
                      ? "A clear view of your stock, resellers and fulfilment activity."
                      : "Your warehouse tasks, priorities and dispatches for today."}
              </p>
            </div>
            <div className="portal-title-actions">
              {role === "reseller" && (
                <>
                  <PageLink to="/reseller/catalogue" variant="outline">
                    <Package />
                    Browse products
                  </PageLink>
                  <PageLink to="/reseller/create-fulfilment">
                    <Plus />
                    Create fulfilment
                  </PageLink>
                </>
              )}
              {role === "admin" && section === "products" && (
                <PageLink to="/admin/add-product">
                  <Plus />
                  Add product
                </PageLink>
              )}
              {role === "warehouse" && (
                <PageLink to="/warehouse/fulfilment">
                  <PackageCheck />
                  Open task queue
                </PageLink>
              )}
            </div>
          </div>}
          {search ? (
            <>
              <SectionTitle title={`Search results for “${search}”`} />
              <OrdersTable role={role} section="fulfilment" initialQuery={search} />
              <div className="portal-products">
                <div className="product-grid">
                  {products
                    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
                    .map((p) => (
                      <ProductCard key={p.id} product={p} approved={role !== "warehouse"} />
                    ))}
                </div>
              </div>
            </>
          ) : (
            <PortalContent role={role} section={section} />
          )}
          <div className="portal-bottom-note">
            RA Reseller · United Kingdom · Amounts in pounds.
          </div>
        </main>
      </div>
    </div>
  );
}
function downloadReport(rows: { reference: string; customer: string; status: string; total: number }[]) {
  const blob = new Blob(
    [
      "Reference,Customer,Status,Delivery GBP\n" +
        rows.map((row) => `${row.reference},${row.customer},${row.status},${row.total.toFixed(2)}`).join("\n"),
    ],
    { type: "text/csv" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ra-reseller-fulfilment.csv";
  link.click();
  URL.revokeObjectURL(url);
}
function Overview({ role }: { role: Role }) {
  const purchases = useRecords<PurchaseRow[]>("/purchases", role !== "warehouse");
  const reservations = useRecords<ReservationRow[]>("/reservations", role !== "warehouse");
  const fulfilments = useRecords<FulfillmentRow[]>("/fulfillment-requests");
  const adminReport = useRecords<AdminReport>("/admin/reports/overview", role === "admin");
  const resellerReport = useRecords<ResellerReport>("/reports/overview", role === "reseller");
  const warehouseReport = useRecords<{ fulfillmentByStatus: Record<string, number> }>(
    "/warehouse/reports/overview",
    role === "warehouse",
  );
  const resellers = useRecords<ResellerRow[]>("/admin/resellers?limit=100", role === "admin");
  const catalog = useRecords<{ id: string }[]>("/catalog/products?limit=100&sort=newest", role === "admin");
  const purchaseRows = purchases.data ?? [];
  const reservationRows = reservations.data ?? [];
  const fulfillmentRows = fulfilments.data ?? [];
  const confirmed = purchaseRows.filter((row) => row.status === "confirmed" || row.status === "allocated");
  const pendingPay = purchaseRows.filter((row) => row.status === "awaiting_payment");
  const delivered = fulfillmentRows.filter((row) => row.status === "delivered").length;
  const warehouseCounts = warehouseReport.data?.fulfillmentByStatus ?? {};
  const catalogue = useLiveCatalog();
  const openFulfilments = Object.entries(adminReport.data?.fulfillmentByStatus ?? {})
    .filter(([status]) => !["delivered", "cancelled", "returned"].includes(status))
    .reduce((sum, [, count]) => sum + count, 0);
  const figure = (value: number | undefined) => (value === undefined ? "…" : String(value));
  const metrics =
    role === "reseller"
      ? [
          ["Total purchases", money(confirmed.reduce((sum, row) => sum + row.grossMinor, 0) / 100), `${confirmed.length} confirmed`],
          ["Active reservations", String(reservationRows.filter((row) => row.status === "active").length), "Held for 72 hours"],
          ["Available allocated stock", figure(resellerReport.data?.openAllocations), "Ready for fulfilment"],
          ["Active fulfilment requests", figure(resellerReport.data?.openFulfillments), "Still with the warehouse"],
          ["Pending payments", money(pendingPay.reduce((sum, row) => sum + row.grossMinor, 0) / 100), `${pendingPay.length} awaiting payment`],
          ["Completed deliveries", String(delivered), "Marked delivered"],
        ]
      : role === "admin"
        ? [
            ["Total resellers", figure(resellers.data?.length), `${resellers.data?.filter((row) => row.status === "pending").length ?? 0} pending approvals`],
            ["Total products", figure(catalog.data?.length), "In the catalogue"],
            ["Warehouse stock", figure(adminReport.data?.stockOnHand), "Units on hand"],
            ["Active reservations", figure(adminReport.data?.openReservations), "Open holds"],
            ["Active fulfilments", figure(adminReport.isSuccess ? openFulfilments : undefined), "Still open"],
            ["Pending payments", figure(adminReport.data?.purchasesAwaitingPayment), "Purchases awaiting payment"],
          ]
        : [
            ["Pending picking", figure(warehouseReport.isSuccess ? (warehouseCounts.ready_for_picking ?? warehouseCounts.confirmed ?? 0) : undefined), "Waiting to be picked"],
            ["Currently picking", figure(warehouseReport.isSuccess ? (warehouseCounts.picking ?? 0) : undefined), "In progress"],
            ["Awaiting packing", figure(warehouseReport.isSuccess ? (warehouseCounts.picked ?? 0) + (warehouseCounts.packing ?? 0) : undefined), "At the packing bench"],
            ["Ready for dispatch", figure(warehouseReport.isSuccess ? (warehouseCounts.ready_for_dispatch ?? warehouseCounts.packed ?? 0) : undefined), "Ready to leave"],
            ["Dispatched", figure(warehouseReport.isSuccess ? (warehouseCounts.dispatched ?? 0) + (warehouseCounts.in_transit ?? 0) : undefined), "On the way"],
            ["Failed deliveries", figure(warehouseReport.isSuccess ? (warehouseCounts.failed_delivery ?? 0) : undefined), "Needs attention"],
          ];
  return (
    <>
      <div className="stats-grid">
        {metrics.map((m, i) => {
          const Icon = [ShoppingCart, Clock, Box, Truck, Wallet, PackageCheck][i] ?? Box;
          return (
            <div className="stat-card" key={m[0]}>
              <div className="stat-label">
                {m[0]}
                <Icon />
              </div>
              <strong>{m[1]}</strong>
              <small>
                <span>{i === 0 && role !== "warehouse" ? "↗ 12.8%" : ""}</span>
                {m[2]}
              </small>
            </div>
          );
        })}
      </div>
      <div className="dashboard-columns">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>
                {role === "reseller"
                  ? "Recent fulfilment orders"
                  : role === "admin"
                    ? "Sales & fulfilment activity"
                    : "Today’s fulfilment queue"}
              </h3>
              <p>
                {role === "reseller"
                  ? "Keep track of your latest customer orders."
                  : "Live orders from the warehouse."}
              </p>
            </div>
            <PageLink to={`/${role}/fulfilment`} variant="ghost">
              View all <ArrowRight />
            </PageLink>
          </div>
          {role === "admin" ? (
            <div className="panel-body">
              <strong className="text-2xl">{money((adminReport.data?.recordedRevenueMinor ?? 0) / 100)}</strong>
              <p className="form-note">Recorded payments</p>
              <div className="chart">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                  <div className="chart-col" key={d}>
                    <div className={`chart-bar bar-${i}`} />
                    <small>{d}</small>
                  </div>
                ))}
              </div>
              <div className="chart-legend">
                <span>● Wholesale purchases</span>
                <span>{adminReport.data?.purchasesConfirmed ?? 0} confirmed purchases</span>
              </div>
            </div>
          ) : (
            <OrderRows
              compact
              role={role}
              rows={fulfillmentRows.slice(0, 4).map((row) => ({
                id: row.resellerOrderReference || row.id.slice(0, 8),
                reference: row.resellerOrderReference,
                customer: row.recipientName || "No recipient yet",
                postcode: [row.city, row.postalCode].filter(Boolean).join(" · "),
                product: row.items[0]?.productName ?? "Products",
                qty: row.items.reduce((sum, item) => sum + item.quantity, 0),
                date: ukDate(row.createdAt),
                status: titleStatus(row.status),
                total: (row.deliveryGrossMinor ?? 0) / 100,
                staff: "Warehouse",
              }))}
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>{role === "warehouse" ? "Warehouse activity" : "Recent activity"}</h3>
            <Activity size={17} className="text-muted-foreground" />
          </div>
          <div className="panel-body">
            {[
              {
                icon: PackageCheck,
                title: "Order FUL-2047 is being packed",
                text: "Today, 10:42 · Warehouse update",
              },
              {
                icon: Wallet,
                title:
                  role === "warehouse" ? "Picking task completed" : "Payment verification complete",
                text: "Today, 09:28 · " + (role === "warehouse" ? "Alex Morgan" : "PUR-1084"),
              },
              { icon: Truck, title: "Shipment on its way", text: "Today, 08:56 · FUL-2048" },
              { icon: Box, title: "New stock available", text: "Yesterday, 16:30 · Home & living" },
            ].map((a) => (
              <div className="activity-row" key={a.title}>
                <span className="activity-icon">
                  <a.icon />
                </span>
                <div>
                  <strong>{a.title}</strong>
                  <p>{a.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="dashboard-banner">
        <div>
          <h3>
            {role === "reseller"
              ? "Your next sale starts with the right product."
              : role === "admin"
                ? "A few things need your attention."
                : "Every packed order is another happy customer."}
          </h3>
          <p>
            {role === "reseller"
              ? "Discover fresh arrivals and customer favourites in your wholesale catalogue."
              : role === "admin"
                ? "12 reseller applications and 9 payment proofs are waiting for review."
                : "View priority tasks and keep today’s dispatches on schedule."}
          </p>
        </div>
        <PageLink
          to={`/${role}/${role === "reseller" ? "catalogue" : role === "admin" ? "resellers" : "picking"}`}
          variant="lime"
        >
          {role === "reseller"
            ? "Explore catalogue"
            : role === "admin"
              ? "Review applications"
              : "Start picking"}
          <ArrowRight />
        </PageLink>
      </div>
      {role === "reseller" ? (
        <section className="portal-products">
          <SectionTitle
            title="Recommended for your business"
            action={
              <PageLink to="/reseller/catalogue" variant="ghost">
                View catalogue <ArrowRight />
              </PageLink>
            }
          />
          <div className="product-grid">
            {catalogue.products.slice(0, 4).map((p) => (
              <ProductCard product={p} approved portal key={p.id} />
            ))}
          </div>
        </section>
      ) : (
        <div className="portal-products">
          <SectionTitle
            title={role === "admin" ? "Operational priorities" : "Stock that needs attention"}
          />
          <Inventory role={role} compact />
        </div>
      )}
    </>
  );
}
function OrderRows({
  role,
  rows,
  compact = false,
  onView,
}: {
  role: Role;
  rows: typeof orders;
  compact?: boolean;
  onView?: (id: string) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Fulfilment reference</th>
            {!compact && <th>Customer / destination</th>}
            <th>Status</th>
            {role !== "warehouse" && <th>Service charges</th>}
            {role === "warehouse" && <th>Assigned to</th>}
            {!compact && <th>Date</th>}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <td>
                <strong>{o.id}</strong>
                <small>
                  {o.reference} · {o.qty} items
                </small>
              </td>
              {!compact && (
                <td>
                  {o.customer}
                  <small>{o.postcode}</small>
                </td>
              )}
              <td>
                <Status status={o.status} />
              </td>
              {role !== "warehouse" && <td>{money(o.total)}</td>}
              {role === "warehouse" && <td>{o.staff}</td>}
              {!compact && <td>{o.date}</td>}
              <td>
                {onView ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`View ${o.id}`}
                    onClick={() => onView(o.id)}
                  >
                    <ChevronRight size={15} />
                  </Button>
                ) : (
                  <PageLink to={`/${role}/fulfilment`} variant="ghost">
                    <ChevronRight />
                  </PageLink>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function OrdersTable({
  role,
  section,
  initialQuery = "",
}: {
  role: Role;
  section: string;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState("All statuses");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const fulfilments = useRecords<FulfillmentRow[]>("/fulfillment-requests");
  const data = (fulfilments.data ?? []).map((row) => ({
    id: row.id,
    reference: row.resellerOrderReference,
    customer: row.recipientName || "No recipient yet",
    postcode: [row.city, row.postalCode].filter(Boolean).join(" · "),
    product: row.items[0]?.productName ?? "Products",
    qty: row.items.reduce((sum, item) => sum + item.quantity, 0),
    date: ukDate(row.createdAt),
    status: titleStatus(row.status),
    total: (row.deliveryGrossMinor ?? 0) / 100,
    staff: "Warehouse",
  }));
  const filtered = data.filter(
    (o) =>
      (filter === "All statuses" || o.status === filter) &&
      `${o.id} ${o.customer} ${o.reference}`.toLowerCase().includes(query.toLowerCase()),
  );
  const order = data.find((o) => o.id === detail);
  return (
    <>
      <div className="panel">
        <div className="table-toolbar">
          <SearchField
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(1);
            }}
            placeholder="Search reference or customer…"
          />
          <select
            aria-label="Filter status"
            className="field-select"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option>All statuses</option>
            {[...new Set(data.map((row) => row.status))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={() => downloadReport(filtered)}>
            <ArrowDownToLine />
            Export
          </Button>
        </div>
        {filtered.length ? (
          <OrderRows
            role={role}
            rows={filtered.slice((page - 1) * 5, page * 5)}
            onView={setDetail}
          />
        ) : (
          <Empty title="No orders found" description="Change your search or status filter." />
        )}
        <div className="pagination">
          <span>
            {fulfilments.isLoading ? "Loading…" : `${filtered.length} ${section === "tracking" ? "shipments" : "orders"}`} · Page {page}{" "}
            of {Math.max(1, Math.ceil(filtered.length / 5))}
          </span>
          <div>
            <Button
              size="icon"
              variant="outline"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="Next page"
              disabled={page * 5 >= filtered.length}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
      {order && (
        <Modal title={`${order.id} · Order details`} onClose={() => setDetail(null)}>
          <Status status={order.status} />
          <div className="summary-line">
            <span>Reseller reference</span>
            <strong>{order.reference}</strong>
          </div>
          <div className="summary-line">
            <span>Product</span>
            <strong>
              {order.product} × {order.qty}
            </strong>
          </div>
          <h3 className="mt-6">Delivery destination</h3>
          <p>
            {order.customer}
            <br />
            {order.postcode}
            <br />
            Deliver to customer · Blind packaging
          </p>
          {role !== "warehouse" && (
            <>
              <div className="summary-line">
                <span>Product wholesale charges</span>
                <strong>See purchase invoice</strong>
              </div>
              <div className="summary-line">
                <span>Delivery charge</span>
                <strong>{money(order.total)}</strong>
              </div>
              <div className="summary-line">
                <span>VAT</span>
                <strong>Unconfirmed</strong>
              </div>
            </>
          )}
          <h3 className="mt-6 mb-5">Shipment progress</h3>
          <Timeline status={order.status} />
          <p className="form-note">Tracking appears here once the warehouse adds a shipment.</p>
          {role === "warehouse" && (
            <PageLink to="/warehouse/picking">
              Open picking task <ArrowRight />
            </PageLink>
          )}
        </Modal>
      )}
    </>
  );
}
function Timeline({ status }: { status: string }) {
  const steps = [
    "Confirmed",
    "Ready for Picking",
    "Packing",
    "Dispatched",
    "In Transit",
    "Delivered",
  ];
  const index = steps.indexOf(status);
  return (
    <div className="timeline">
      {steps.map((s, i) => (
        <div className={`timeline-item ${i <= index ? "complete" : ""}`} key={s}>
          <span className="timeline-dot">
            {i <= index ? <Check size={12} /> : <Clock size={12} />}
          </span>
          <div>
            <strong>{s}</strong>
            <small>{i <= index ? "Sample update · 04 Dec 2026" : "Awaiting update"}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
function Inventory({ role, compact = false }: { role: Role; compact?: boolean }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const balances = useRecords<BalanceRow[]>("/inventory/balances", role !== "reseller");
  const allocations = useRecords<AllocationRow[]>("/allocations", role === "reseller");
  const stockRows =
    role === "reseller"
      ? (allocations.data ?? []).map((row) => ({
          id: row.id,
          name: row.productName,
          sku: row.sku,
          a: row.quantityAllocated,
          b: row.quantityAllocated,
          c: row.quantityCommitted,
          d: row.quantityFulfilled,
          e: row.quantityRemaining,
          status: titleStatus(row.status),
        }))
      : (balances.data ?? []).map((row) => ({
          id: row.id,
          name: row.productName,
          sku: row.sku,
          a: row.onHand,
          b: row.available,
          c: row.reserved,
          d: row.allocated,
          e: row.warehouseName,
          status: row.available <= 0 ? "Out of stock" : row.available < 5 ? "Low stock" : "Available",
        }));
  const visible = stockRows
    .filter((row) => `${row.name} ${row.sku}`.toLowerCase().includes(query.toLowerCase()))
    .slice(0, compact ? 3 : 20);
  return (
    <>
      <div className="panel">
        {!compact && (
          <div className="table-toolbar">
            <SearchField value={query} onChange={setQuery} placeholder="Search product or SKU…" />
            {role === "admin" && (
              <Button variant="outline" onClick={() => setModal(true)}>
                <Plus />
                Stock adjustment
              </Button>
            )}
          </div>
        )}
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product / SKU</th>
                <th>{role === "reseller" ? "Purchased" : "On hand"}</th>
                <th>{role === "reseller" ? "Allocated" : "Available"}</th>
                <th>{role === "reseller" ? "Committed" : "Reserved"}</th>
                <th>{role === "reseller" ? "Fulfilled" : "Allocated"}</th>
                <th>{role === "reseller" ? "Remaining" : "Warehouse"}</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7}>No stock records yet.</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.name || "Product"}</strong>
                      <small>{row.sku}</small>
                    </td>
                    <td>{row.a}</td>
                    <td>{row.b}</td>
                    <td>{row.c}</td>
                    <td>{row.d}</td>
                    <td>{row.e}</td>
                    <td>
                      <Status status={row.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {modal && (
        <Modal title="Stock adjustment" onClose={() => setModal(false)}>
          <StockAdjustment
            rows={balances.data ?? []}
            onDone={() => {
              setModal(false);
              void queryClient.invalidateQueries({ queryKey: ["records", "/inventory/balances"] });
            }}
          />
        </Modal>
      )}
    </>
  );
}
function StockAdjustment({ rows, onDone }: { rows: BalanceRow[]; onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [balanceId, setBalanceId] = useState("");
  const selected = rows.find((row) => row.id === balanceId);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!selected?.variantId) {
          setError("Choose a stock line.");
          return;
        }
        const form = new FormData(event.currentTarget);
        const nextQuantity = Number(form.get("quantity"));
        const quantityDelta = nextQuantity - selected.onHand;
        if (!Number.isInteger(nextQuantity) || nextQuantity < 0) {
          setError("Enter a whole quantity of zero or more.");
          return;
        }
        if (quantityDelta === 0) {
          setError("The quantity is already that number.");
          return;
        }
        setBusy(true);
        setError("");
        void apiFetch("/inventory/adjustments", {
          method: "POST",
          headers: { "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({
            warehouseId: selected.warehouseId,
            variantId: selected.variantId,
            quantityDelta,
            reason: String(form.get("reason") ?? ""),
          }),
        })
          .then(() => {
            toast.success("Stock updated.");
            onDone();
          })
          .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
          .finally(() => setBusy(false));
      }}
    >
      <div className="field">
        <label>Stock line</label>
        <select name="balanceId" required value={balanceId} onChange={(event) => setBalanceId(event.target.value)}>
          <option value="" disabled>
            Choose a product
          </option>
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.productName} · {row.sku} · {row.warehouseName}
            </option>
          ))}
        </select>
      </div>
      {selected ? (
        <div className="stock-now">
          <span>On hand <strong>{selected.onHand}</strong></span>
          <span>Reserved <strong>{selected.reserved}</strong></span>
          <span>Allocated <strong>{selected.allocated}</strong></span>
          <span>Available <strong>{selected.available}</strong></span>
        </div>
      ) : (
        <p className="form-note">Choose a product to load the quantity already in the warehouse.</p>
      )}
      <div className="field">
        <label>New quantity on hand</label>
        <input
          key={selected?.id ?? "none"}
          name="quantity"
          type="number"
          min="0"
          step="1"
          required
          disabled={!selected}
          defaultValue={selected?.onHand ?? ""}
          aria-label="New quantity on hand"
        />
      </div>
      <div className="field">
        <label>Reason</label>
        <textarea name="reason" required aria-label="Reason" />
      </div>
      {error ? <p className="form-note">{error}</p> : null}
      <Button disabled={busy || !selected}>{busy ? "Saving…" : "Save adjustment"}</Button>
    </form>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <Button size="icon" variant="ghost" aria-label="Close dialog" onClick={onClose}>
            <X />
          </Button>
        </div>
        <div className="modal-content">{children}</div>
      </section>
    </div>
  );
}
function Purchases({ reservation = false }: { reservation?: boolean }) {
  const queryClient = useQueryClient();
  const catalog = useLiveCatalog();
  const reservations = useRecords<ReservationRow[]>("/reservations", reservation);
  const purchases = useRecords<PurchaseRow[]>("/purchases", !reservation);
  const [detail, setDetail] = useState<string | null>(null);
  const rows = reservation
    ? (reservations.data ?? []).map((row) => ({
        id: row.id,
        product: row.productName,
        sku: row.sku,
        quantity: row.quantity,
        extra: ukDate(row.expiresAt),
        status: titleStatus(row.status),
        when: ukDate(row.createdAt),
        imagePath:
          row.imagePath ||
          catalog.products.find((item) => item.id === row.productSlug || item.name === row.productName)?.imageUrl ||
          "",
        productSlug: row.productSlug ?? "",
        wholesale: money((row.grossMinor || row.wholesalePriceMinor * row.quantity) / 100),
      }))
    : (purchases.data ?? []).map((row) => ({
        id: row.id,
        product: row.productName,
        sku: "",
        quantity: row.quantity,
        extra: money(row.grossMinor / 100),
        status: titleStatus(row.status),
        when: ukDate(row.createdAt),
        imagePath: "",
        productSlug: "",
        wholesale: money(row.grossMinor / 100),
      }));
  const selected = rows.find((row) => row.id === detail);
  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <h3>{reservation ? "Active stock reservations" : "Purchase history"}</h3>
          <span className="form-note">{rows.length} records</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Product</th>
                <th>Quantity</th>
                <th>{reservation ? "Expiry" : "Wholesale cost"}</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No {reservation ? "reservations" : "purchases"} yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.id.slice(0, 8)}
                      <small>{row.when}</small>
                    </td>
                    <td>
                      <div className="product-cell">
                        {row.imagePath ? (
                          <img src={row.imagePath} alt="" />
                        ) : (
                          <span className="product-photo-fallback" />
                        )}
                        <span>
                          {row.productSlug ? (
                            <Link to="/reseller/product/$id" params={{ id: row.productSlug }}>
                              {row.product || "Product"}
                            </Link>
                          ) : (
                            row.product || "Product"
                          )}
                          <small>{row.sku}</small>
                        </span>
                      </div>
                    </td>
                    <td>{row.quantity}</td>
                    <td>{row.extra}</td>
                    <td>
                      <Status status={row.status} />
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="View record"
                        onClick={() => setDetail(row.id)}
                      >
                        <ChevronRight />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {selected && (
        <Modal title={selected.product || "Record"} onClose={() => setDetail(null)}>
          {selected.imagePath ? <img className="record-photo" src={selected.imagePath} alt={selected.product || "Product"} /> : null}
          <h3>{selected.product || "Product"}</h3>
          {selected.sku ? <p className="form-note">SKU: {selected.sku}</p> : null}
          <p>
            Quantity {selected.quantity}
            <br />
            {selected.when}
          </p>
          {reservation ? (
            <div className="summary-line">
              <span>Wholesale</span>
              <strong>{selected.wholesale}</strong>
            </div>
          ) : null}
          {selected.productSlug ? (
            <PageLink to={`/reseller/product/${selected.productSlug}`} variant="outline">
              View product
            </PageLink>
          ) : null}
          <div className="summary-line">
            <span>Status</span>
            <Status status={selected.status} />
          </div>
          <div className="summary-line">
            <span>{reservation ? "Expires" : "Wholesale cost"}</span>
            <strong>{selected.extra}</strong>
          </div>
          {reservation && selected.status === "Active" ? (
            <Button
              variant="outline"
              onClick={() => {
                void apiFetch(`/reservations/${selected.id}/cancel`, { method: "POST" })
                  .then(() => {
                    toast.success("Reservation cancelled.");
                    void queryClient.invalidateQueries({ queryKey: ["records", "/reservations"] });
                    setDetail(null);
                  })
                  .catch(() => toast.error("That reservation could not be cancelled."));
              }}
            >
              Cancel reservation
            </Button>
          ) : null}
        </Modal>
      )}
    </>
  );
}
function Payments({ role }: { role: Role }) {
  const payments = useRecords<
    { id: string; amountMinor: number; status: string; createdAt: string }[]
  >("/payments");
  const invoices = useRecords<
    { id: string; number: string; status: string; grossMinor: number; issuedAt: string }[]
  >("/invoices");
  const [openId, setOpenId] = useState<string | null>(null);
  const detail = useRecords<{
    number: string;
    status: string;
    grossMinor: number;
    vatMinor: number;
    issuedAt: string;
    lines: { description: string; quantity: number; grossMinor: number }[];
  }>(`/invoices/${openId ?? "00000000-0000-0000-0000-000000000000"}`, Boolean(openId));
  const pending = (payments.data ?? [])
    .filter((row) => row.status !== "paid")
    .reduce((sum, row) => sum + row.amountMinor, 0);
  const paid = (payments.data ?? [])
    .filter((row) => row.status === "paid")
    .reduce((sum, row) => sum + row.amountMinor, 0);
  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            Awaiting payment
            <ShoppingCart />
          </div>
          <strong>{money(pending / 100)}</strong>
          <small>{role === "admin" ? "Every account" : "Your account"}</small>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            Paid online
            <Truck />
          </div>
          <strong>{money(paid / 100)}</strong>
          <small>Card payments recorded by Stripe</small>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            VAT status
            <ShieldCheck />
          </div>
          <strong>Not set</strong>
          <small>No VAT rate is applied</small>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <h3>Payments</h3>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(payments.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={3}>{payments.isLoading ? "Loading…" : "No payments yet."}</td>
                </tr>
              ) : (
                payments.data?.map((row) => (
                  <tr key={row.id}>
                    <td>{ukDate(row.createdAt)}</td>
                    <td>{money(row.amountMinor / 100)}</td>
                    <td>
                      <Status status={titleStatus(row.status)} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <h3>Invoices</h3>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Amount</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(invoices.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4}>{invoices.isLoading ? "Loading…" : "No invoices yet."}</td>
                </tr>
              ) : (
                invoices.data?.map((row) => (
                  <tr key={row.id}>
                    <td>{row.number}</td>
                    <td>{money(row.grossMinor / 100)}</td>
                    <td>
                      <Status status={titleStatus(row.status)} />
                    </td>
                    <td>
                      <Button variant="ghost" size="sm" onClick={() => setOpenId(row.id)}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {openId && detail.data ? (
        <Modal title={detail.data.number} onClose={() => setOpenId(null)}>
          <p>Issued {ukDate(detail.data.issuedAt)}</p>
          {detail.data.lines.map((line) => (
            <div className="summary-line" key={line.description}>
              <span>
                {line.description} × {line.quantity}
              </span>
              <strong>{money(line.grossMinor / 100)}</strong>
            </div>
          ))}
          <div className="summary-line">
            <span>VAT</span>
            <strong>{detail.data.vatMinor ? money(detail.data.vatMinor / 100) : "Not set"}</strong>
          </div>
          <div className="summary-line total">
            <span>Total</span>
            <strong>{money(detail.data.grossMinor / 100)}</strong>
          </div>
          <Status status={titleStatus(detail.data.status)} />
        </Modal>
      ) : null}
    </>
  );
}
function SettingsScreen({ role }: { role: Role }) {
  const { account } = useAccount();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>{role === "admin" ? "VAT" : "Your sign-in"}</h3>
        </div>
        <div className="panel-body">
          {role === "admin" ? (
            <p>
              VAT registration is not set. Wholesale and delivery amounts are stored in pence, and no VAT rate is added.
            </p>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setError("");
                void apiFetch("/me", {
                  method: "PATCH",
                  body: JSON.stringify({
                    fullName: String(form.get("fullName") ?? ""),
                    phone: String(form.get("phone") ?? "") || null,
                  }),
                })
                  .then(() => {
                    toast.success("Profile saved.");
                    void queryClient.invalidateQueries({ queryKey: ["me"] });
                  })
                  .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."));
              }}
            >
              <div className="field">
                <label>Full name</label>
                <input name="fullName" required defaultValue={account?.fullName ?? ""} />
              </div>
              <div className="field">
                <label>Email</label>
                <input value={account?.email ?? ""} readOnly aria-label="Email" />
              </div>
              <div className="field">
                <label>Phone</label>
                <input name="phone" defaultValue={account?.phone ?? ""} />
              </div>
              {error ? <p className="form-note">{error}</p> : null}
              <Button className="mt-5">Save profile</Button>
            </form>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>How the platform works</h3>
        </div>
        <div className="panel-body">
          <div className="summary-line">
            <span>Reservation</span>
            <strong>72 hours</strong>
          </div>
          <div className="summary-line">
            <span>Checkout hold</span>
            <strong>30 minutes</strong>
          </div>
          <div className="summary-line">
            <span>Wholesale payment</span>
            <strong>Paid online before allocation</strong>
          </div>
          <div className="summary-line">
            <span>Packing</span>
            <strong>No extra charge</strong>
          </div>
          <p className="form-note">A fulfilment request can be confirmed only when a delivery price exists for that destination.</p>
        </div>
      </section>
    </div>
  );
}
function Resellers() {
  const queryClient = useQueryClient();
  const resellers = useRecords<ResellerRow[]>("/admin/resellers?limit=100");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = resellers.data ?? [];
  const current = rows.find((row) => row.id === selected);
  const pending = rows.filter((row) => row.status === "pending").length;
  const review = (id: string, action: "approve" | "reject" | "suspend") => {
    void apiFetch(`/admin/resellers/${id}/${action}`, { method: "POST" })
      .then(() => {
        toast.success(
          action === "approve" ? "Reseller approved." : action === "suspend" ? "Reseller suspended." : "Reseller declined.",
        );
        void queryClient.invalidateQueries({ queryKey: ["records", "/admin/resellers?limit=100"] });
        setSelected(null);
      })
      .catch(() => toast.error("That update could not be saved."));
  };
  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <h3>Business registration requests</h3>
          <Status status={`${pending} pending approvals`} />
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Business name</th>
                <th>Full name</th>
                <th>Business email</th>
                <th>Phone number</th>
                <th>Town / city</th>
                <th>Joined</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8}>No reseller accounts yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.businessName}</strong>
                    </td>
                    <td>{row.fullName || row.contactName}</td>
                    <td>{row.email}</td>
                    <td>{row.phone || "—"}</td>
                    <td>{row.city || "—"}</td>
                    <td>{ukDate(row.createdAt) || "—"}</td>
                    <td>
                      <Status status={titleStatus(row.status)} />
                    </td>
                    <td>
                      <Button variant="outline" size="sm" onClick={() => setSelected(row.id)}>
                        Review
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {current && (
        <Modal title={current.businessName} onClose={() => setSelected(null)}>
          <div className="summary-line">
            <span>Full name</span>
            <strong>{current.fullName || current.contactName}</strong>
          </div>
          <div className="summary-line">
            <span>Business email</span>
            <strong>{current.email}</strong>
          </div>
          <div className="summary-line">
            <span>Phone number</span>
            <strong>{current.phone || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Business website</span>
            <strong>{current.website || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Company number</span>
            <strong>{current.companyNumber || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Business address</span>
            <strong>{current.addressLine1 || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Town / city</span>
            <strong>{current.city || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>UK postcode</span>
            <strong>{current.postalCode || "—"}</strong>
          </div>
          <div className="summary-line">
            <span>Status</span>
            <strong>{titleStatus(current.status)}</strong>
          </div>
          <div className="quick-actions">
            {current.status !== "active" ? (
              <Button onClick={() => review(current.id, "approve")}>
                <Check />
                Approve
              </Button>
            ) : null}
            {current.status === "pending" ? (
              <Button variant="outline" onClick={() => review(current.id, "reject")}>
                Decline
              </Button>
            ) : null}
            {current.status === "active" ? (
              <Button variant="outline" onClick={() => review(current.id, "suspend")}>
                Suspend
              </Button>
            ) : null}
          </div>
        </Modal>
      )}
      <section className="panel">
        <div className="panel-head">
          <h3>Add a reseller</h3>
        </div>
        <div className="panel-body">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              setBusy(true);
              setError("");
              void apiFetch("/admin/resellers", {
                method: "POST",
                body: JSON.stringify({
                  fullName: String(form.get("fullName") ?? ""),
                  businessName: String(form.get("businessName") ?? ""),
                  email: String(form.get("email") ?? ""),
                  password: String(form.get("password") ?? ""),
                  phone: String(form.get("phone") ?? ""),
                  website: String(form.get("website") ?? "") || null,
                  companyNumber: String(form.get("companyNumber") ?? "") || null,
                  addressLine1: String(form.get("addressLine1") ?? ""),
                  city: String(form.get("city") ?? ""),
                  postalCode: String(form.get("postalCode") ?? ""),
                  approve: form.get("approve") === "on",
                }),
              })
                .then(() => {
                  toast.success("Reseller account created. They can sign in with this password.");
                  formEl.reset();
                  void queryClient.invalidateQueries({ queryKey: ["records", "/admin/resellers?limit=100"] });
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Full name</label>
                <input name="fullName" required />
              </div>
              <div className="field">
                <label>Business name</label>
                <input name="businessName" required />
              </div>
              <div className="field">
                <label>Business email</label>
                <input name="email" type="email" required />
              </div>
              <div className="field">
                <label>Phone number</label>
                <input name="phone" required />
              </div>
              <div className="field">
                <label>Business website (optional)</label>
                <input name="website" />
              </div>
              <div className="field">
                <label>Company number (optional)</label>
                <input name="companyNumber" />
              </div>
              <div className="field form-full">
                <label>Business address</label>
                <input name="addressLine1" required />
              </div>
              <div className="field">
                <label>Town / city</label>
                <input name="city" required />
              </div>
              <div className="field">
                <label>UK postcode</label>
                <input name="postalCode" required />
              </div>
              <div className="field">
                <label>Password</label>
                <PasswordInput name="password" minLength={8} required autoComplete="new-password" />
              </div>
              <label className="check-field form-full">
                <input name="approve" type="checkbox" defaultChecked />
                Approve now so they can trade
              </label>
            </div>
            <p className="form-note">No invitation email is sent. They sign in with this email and password.</p>
            {error ? <p className="form-note">{error}</p> : null}
            <Button disabled={busy}>{busy ? "Saving…" : "Create reseller"}</Button>
          </form>
        </div>
      </section>
    </>
  );
}
function Operations({ section }: { section: string }) {
  const queryClient = useQueryClient();
  const requests = useRecords<FulfillmentRow[]>("/fulfillment-requests");
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const wanted =
    section === "picking"
      ? ["ready_for_picking", "picking"]
      : section === "packing"
        ? ["picked", "packing"]
        : ["packed", "ready_for_dispatch"];
  const queue = (requests.data ?? []).filter((row) => wanted.includes(row.status));
  const current = queue.find((row) => row.id === selectedId) ?? queue[0];
  const nextStatus: Record<string, string> = {
    ready_for_picking: "picking",
    picking: "picked",
    picked: "packing",
    packing: "packed",
    packed: "ready_for_dispatch",
    ready_for_dispatch: "dispatched",
  };
  const next = current ? nextStatus[current.status] : "";
  return (
    <div className="operational-grid">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>{section === "picking" ? "Picking" : section === "packing" ? "Packing" : "Dispatch"}</h3>
            <p>{queue.length} open</p>
          </div>
          {current ? <Status status={titleStatus(current.status)} /> : null}
        </div>
        <div className="panel-body">
          {queue.length === 0 ? (
            <p>{requests.isLoading ? "Loading…" : "Nothing is waiting in this step."}</p>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!current || !next) return;
                const form = new FormData(event.currentTarget);
                const note = String(form.get("note") ?? "").trim();
                const tracking = String(form.get("tracking") ?? "").trim();
                setBusy(true);
                setError("");
                const run = async () => {
                  if (next === "dispatched") {
                    await apiFetch(`/fulfillment-requests/${current.id}/shipment`, {
                      method: "POST",
                      body: JSON.stringify({ trackingNumber: tracking }),
                    });
                  }
                  await apiFetch(`/fulfillment-requests/${current.id}/transition`, {
                    method: "POST",
                    headers: { "Idempotency-Key": crypto.randomUUID() },
                    body: JSON.stringify({ toStatus: next, note }),
                  });
                  toast.success("Updated.");
                  setSelectedId("");
                  void queryClient.invalidateQueries({ queryKey: ["records", "/fulfillment-requests"] });
                };
                void run()
                  .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                  .finally(() => setBusy(false));
              }}
            >
              <div className="field">
                <label>Request</label>
                <select value={current.id} onChange={(event) => setSelectedId(event.target.value)}>
                  {queue.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.resellerOrderReference} · {row.recipientName || row.city}
                    </option>
                  ))}
                </select>
              </div>
              {current.items.map((item) => (
                <div className="summary-line" key={`${item.productName}-${item.quantity}`}>
                  <span>{item.productName}</span>
                  <strong>× {item.quantity}</strong>
                </div>
              ))}
              {next === "dispatched" ? (
                <div className="field">
                  <label>Tracking number</label>
                  <input name="tracking" required />
                </div>
              ) : null}
              <div className="field">
                <label>Note</label>
                <textarea name="note" required defaultValue={titleStatus(next)} />
              </div>
              {error ? <p className="form-note">{error}</p> : null}
              <Button disabled={busy}>{busy ? "Saving…" : titleStatus(next)}</Button>
            </form>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Delivery</h3>
        </div>
        <div className="panel-body">
          {current ? (
            <>
              <h3>{current.recipientName || "Recipient"}</h3>
              <p>
                {current.city}
                <br />
                {current.postalCode}
              </p>
              <div className="summary-line">
                <span>Order reference</span>
                <strong>{current.resellerOrderReference}</strong>
              </div>
              <p className="form-note">Packing has no extra charge. Direct-to-customer parcels use the reseller’s branding.</p>
            </>
          ) : (
            <p>Select a request to see the delivery details.</p>
          )}
        </div>
      </section>
    </div>
  );
}
function ServiceSettings() {
  const queryClient = useQueryClient();
  const methods = useRecords<{ id: string; name: string; code: string; isActive: boolean }[]>("/admin/shipping-methods");
  const definitions = useRecords<{ id: string; name: string; code: string; chargeType: string; isActive: boolean }[]>(
    "/admin/charge-definitions",
  );
  const rules = useRecords<
    { id: string; amountMinor: number; chargeType: string; name: string; shippingMethodId: string | null; calculation: string }[]
  >("/admin/charge-rules");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>Packing</h3>
        </div>
        <div className="panel-body">
          <p>Packing is a warehouse step. There is no packing charge.</p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Delivery methods</h3>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Code</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(methods.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={3}>{methods.isLoading ? "Loading…" : "No delivery methods yet."}</td>
                </tr>
              ) : (
                methods.data?.map((method) => (
                  <tr key={method.id}>
                    <td>{method.name}</td>
                    <td>{method.code}</td>
                    <td>
                      <Status status={method.isActive ? "Active" : "Inactive"} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="panel-body">
          <p className="form-note">A fulfilment request stays blocked until a delivery price matches the destination. £0 is a free delivery. A blank price is not free.</p>
          {(rules.data ?? []).length === 0 ? (
            <p>No delivery price yet.</p>
          ) : (
            (rules.data ?? []).map((rule) => (
              <div className="summary-line" key={rule.id}>
                <span>
                  {rule.name || titleStatus(rule.chargeType)}
                  {rule.shippingMethodId
                    ? ` · ${(methods.data ?? []).find((method) => method.id === rule.shippingMethodId)?.name ?? "Method"}`
                    : " · Any method"}
                </span>
                <strong>{money(rule.amountMinor / 100)}</strong>
              </div>
            ))
          )}
          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const chargeType = String(data.get("chargeType") ?? "delivery");
              const methodId = String(data.get("shippingMethodId") ?? "");
              const amountMinor = Math.round(Number(data.get("amount") ?? 0) * 100);
              setBusy(true);
              setError("");
              const run = async () => {
                let definition = (definitions.data ?? []).find((item) => item.chargeType === chargeType && item.isActive);
                if (!definition) {
                  const created = await apiFetch<{ data: { id: string; name: string; code: string; chargeType: string; isActive: boolean } }>(
                    "/admin/charge-definitions",
                    {
                      method: "POST",
                      body: JSON.stringify({
                        name: chargeType === "failed_delivery" ? "Failed delivery" : "Delivery",
                        code: chargeType === "failed_delivery" ? "failed-delivery" : "delivery",
                        chargeType,
                        isActive: true,
                      }),
                    },
                  );
                  definition = created.data;
                }
                const existing = (rules.data ?? []).find(
                  (rule) => rule.chargeType === chargeType && (rule.shippingMethodId ?? "") === methodId,
                );
                if (existing) {
                  await apiFetch(`/admin/charge-rules/${existing.id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ amountMinor }),
                  });
                  return;
                }
                await apiFetch("/admin/charge-rules", {
                  method: "POST",
                  body: JSON.stringify({
                    chargeDefinitionId: definition.id,
                    amountMinor,
                    calculation: "flat",
                    priority: 0,
                    shippingMethodId: methodId || null,
                  }),
                });
              };
              run()
                .then(() => {
                  toast.success("Delivery price saved.");
                  form.reset();
                  void queryClient.invalidateQueries({ queryKey: ["records", "/admin/charge-rules"] });
                  void queryClient.invalidateQueries({ queryKey: ["records", "/admin/charge-definitions"] });
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Charge</label>
                <select name="chargeType" defaultValue="delivery">
                  <option value="delivery">Delivery</option>
                  <option value="failed_delivery">Failed delivery</option>
                </select>
              </div>
              <div className="field">
                <label>Method</label>
                <select name="shippingMethodId" defaultValue="">
                  <option value="">Any method</option>
                  {(methods.data ?? []).map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Price (£)</label>
                <input name="amount" type="number" min="0" step="0.01" required />
              </div>
            </div>
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="mt-5" disabled={busy}>
              {busy ? "Saving…" : "Save price"}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
function StaffDesk() {
  const queryClient = useQueryClient();
  const staff = useRecords<
    { id: string; email: string; fullName: string; status: string; roles: string[]; warehouses: { id: string; name: string }[] }[]
  >("/admin/staff");
  const warehouses = useRecords<{ id: string; name: string; code: string }[]>("/admin/warehouses");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>Team</h3>
          <span className="form-note">{staff.data?.length ?? 0} people</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Warehouse</th>
                <th>Status</th>
                <th>Password</th>
              </tr>
            </thead>
            <tbody>
              {(staff.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5}>{staff.isLoading ? "Loading…" : "No staff accounts yet."}</td>
                </tr>
              ) : (
                staff.data?.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{person.fullName}</strong>
                      <small>{person.email}</small>
                    </td>
                    <td>{person.roles.map((role) => titleStatus(role)).join(", ")}</td>
                    <td>{person.warehouses.map((warehouse) => warehouse.name).join(", ") || "—"}</td>
                    <td>
                      <Status status={titleStatus(person.status)} />
                    </td>
                    <td>
                      <form
                        className="staff-password"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const formEl = event.currentTarget;
                          const password = String(new FormData(formEl).get("password") ?? "");
                          setBusy(true);
                          setError("");
                          void apiFetch(`/admin/staff/${person.id}/password`, {
                            method: "PATCH",
                            body: JSON.stringify({ password }),
                          })
                            .then(() => {
                              toast.success("Password saved. They can sign in with it.");
                              formEl.reset();
                            })
                            .catch((reason: unknown) =>
                              setError(reason instanceof Error ? reason.message : "That did not work."),
                            )
                            .finally(() => setBusy(false));
                        }}
                      >
                        <PasswordInput name="password" minLength={8} required placeholder="New password" autoComplete="new-password" />
                        <Button type="submit" size="sm" variant="outline" disabled={busy}>
                          Save
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Add a warehouse or admin user</h3>
        </div>
        <div className="panel-body">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              const warehouseId = String(form.get("warehouseId") ?? "");
              setBusy(true);
              setError("");
              const run = async () => {
                const created = await apiFetch<{ data: { id: string; updatedExisting?: boolean } }>("/admin/staff", {
                  method: "POST",
                  body: JSON.stringify({
                    fullName: String(form.get("fullName") ?? ""),
                    email: String(form.get("email") ?? ""),
                    password: String(form.get("password") ?? ""),
                    role: String(form.get("role") ?? "warehouse_staff"),
                  }),
                });
                if (warehouseId) {
                  await apiFetch(`/admin/staff/${created.data.id}/warehouses`, {
                    method: "POST",
                    body: JSON.stringify({ warehouseId }),
                  });
                }
                toast.success(
                  created.data.updatedExisting
                    ? "Password saved. They can sign in with it."
                    : "Account created. They can sign in with this password.",
                );
                void queryClient.invalidateQueries({ queryKey: ["records", "/admin/staff"] });
                formEl.reset();
              };
              run()
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Full name</label>
                <input name="fullName" required />
              </div>
              <div className="field">
                <label>Email</label>
                <input name="email" type="email" required />
              </div>
              <div className="field">
                <label>Password</label>
                <PasswordInput name="password" minLength={8} required autoComplete="new-password" />
              </div>
              <div className="field">
                <label>Role</label>
                <select name="role" defaultValue="warehouse_staff">
                  <option value="warehouse_staff">Warehouse staff</option>
                  <option value="super_admin">Administrator</option>
                </select>
              </div>
              <div className="field">
                <label>Warehouse</label>
                <select name="warehouseId" defaultValue="">
                  <option value="">No warehouse yet</option>
                  {(warehouses.data ?? []).map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="form-note">They sign in with this email and password. No invitation email is sent.</p>
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="mt-5" disabled={busy}>
              {busy ? "Saving…" : "Create account"}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
function Notifications() {
  const queryClient = useQueryClient();
  const notices = useRecords<
    { id: string; title: string; body: string | null; readAt: string | null; createdAt: string }[]
  >("/notifications");
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Recent notifications</h3>
      </div>
      {(notices.data ?? []).length === 0 ? (
        <div className="panel-body">
          <p>{notices.isLoading ? "Loading…" : "No notifications yet."}</p>
        </div>
      ) : (
        notices.data?.map((notice) => (
          <div className="notice-list" key={notice.id}>
            <Bell size={19} />
            <div>
              <h4>{notice.title}</h4>
              <p>{notice.body || "An update is available in your workspace."}</p>
              <small>
                {ukDate(notice.createdAt)} · {notice.readAt ? "Read" : "New"}
              </small>
              {!notice.readAt ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void apiFetch(`/notifications/${notice.id}/read`, { method: "POST" }).then(() =>
                      queryClient.invalidateQueries({ queryKey: ["records", "/notifications"] }),
                    );
                  }}
                >
                  Mark read
                </Button>
              ) : null}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
type AdminProduct = {
  id: string;
  name: string;
  description: string | null;
  status: string;
  categoryName: string | null;
  brandName: string | null;
  categoryId: string | null;
  brandId: string | null;
  variantId: string | null;
  sku: string;
  variantName: string;
  suggestedRetailMinor: number | null;
  wholesaleFromMinor: number | null;
  availableQuantity: number;
  imagePath: string | null;
  packingNotes: string | null;
};

function readPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const comma = text.indexOf(",");
      resolve(comma >= 0 ? text.slice(comma + 1) : text);
    };
    reader.onerror = () => reject(new Error("The photo could not be read."));
    reader.readAsDataURL(file);
  });
}

async function saveProductPhoto(productId: string, file: File) {
  if (file.size > 1_500_000) throw new Error("Use a JPEG, PNG, or WebP under 1.5 MB.");
  const contentType = file.type === "image/png" || file.type === "image/webp" ? file.type : "image/jpeg";
  await apiFetch(`/admin/products/${productId}/images`, {
    method: "POST",
    body: JSON.stringify({ contentType, dataBase64: await readPhoto(file), alt: file.name }),
  });
}

function NameRecords({
  kind,
  rows,
  loading,
}: {
  kind: "category" | "brand";
  rows: { id: string; name: string }[];
  loading: boolean;
}) {
  const queryClient = useQueryClient();
  const path = kind === "category" ? "/admin/categories" : "/admin/brands";
  const listPath = kind === "category" ? "/catalog/categories" : "/catalog/brands";
  const label = kind === "category" ? "category" : "brand";
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["records", listPath] });
    void queryClient.invalidateQueries({ queryKey: ["records", "/admin/catalog"] });
  };
  return (
    <div className="panel-body">
      {loading ? (
        <p>Loading…</p>
      ) : rows.length === 0 ? (
        <p>None yet.</p>
      ) : (
        rows.map((row) => (
          <form
            className="catalog-name-row"
            key={row.id}
            onSubmit={(event) => {
              event.preventDefault();
              const name = String(new FormData(event.currentTarget).get("name") ?? "");
              void apiFetch(`${path}/${row.id}`, { method: "PATCH", body: JSON.stringify({ name }) })
                .then(() => {
                  toast.success("Saved.");
                  refresh();
                })
                .catch((reason: unknown) => toast.error(reason instanceof Error ? reason.message : "That did not work."));
            }}
          >
            <input name="name" defaultValue={row.name} aria-label={row.name} required />
            <Button type="submit" size="sm" variant="outline">
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => {
                void apiFetch<{ data: { removed: boolean } }>(`${path}/${row.id}`, { method: "DELETE" }).then((result) => {
                  toast.success(
                    result.data.removed
                      ? `${label.charAt(0).toUpperCase()}${label.slice(1)} removed.`
                      : `Hidden from the shop. Products still use this ${label}.`,
                  );
                  refresh();
                });
              }}
            >
              Remove
            </Button>
          </form>
        ))
      )}
      <form
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const name = String(new FormData(form).get("name") ?? "");
          void apiFetch(path, { method: "POST", body: JSON.stringify({ name }) }).then(() => {
            toast.success("Saved.");
            form.reset();
            refresh();
          });
        }}
      >
        <div className="field">
          <label>{kind === "category" ? "New category" : "New brand"}</label>
          <input name="name" required />
        </div>
        <Button>Add</Button>
      </form>
    </div>
  );
}
function ProductManagement() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [edit, setEdit] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmRow, setConfirmRow] = useState<string | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [tab, setTab] = useState("Products");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const products = useRecords<AdminProduct[]>("/admin/catalog");
  const categories = useRecords<{ id: string; name: string }[]>("/catalog/categories");
  const brands = useRecords<{ id: string; name: string }[]>("/catalog/brands");
  const rows = products.data ?? [];
  const product = rows.find((item) => item.id === edit);
  const visible = rows.filter((item) => {
    const matchesQuery = `${item.name} ${item.sku} ${item.categoryName ?? ""}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (status === "all" || item.status === status);
  });
  const refreshCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: ["records", "/admin/catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };
  const removeProduct = (item: AdminProduct) => {
    setBusy(true);
    setError("");
    void apiFetch<{ data: { removed: boolean; archived: boolean } }>(`/admin/products/${item.id}`, { method: "DELETE" })
      .then((result) => {
        toast.success(
          result.data.removed
            ? "Product deleted."
            : "This product is on past orders, so it was archived and taken off the shop.",
        );
        refreshCatalog();
        setEdit(null);
        setConfirmDelete(false);
        setSelectedIds((current) => current.filter((id) => id !== item.id));
        setConfirmRow(null);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
      .finally(() => setBusy(false));
  };
  const removeSelected = () => {
    const targets = rows.filter((item) => selectedIds.includes(item.id));
    if (targets.length === 0) return;
    setBusy(true);
    setError("");
    const run = async () => {
      let removed = 0;
      let archived = 0;
      for (const item of targets) {
        const result = await apiFetch<{ data: { removed: boolean } }>(`/admin/products/${item.id}`, { method: "DELETE" });
        if (result.data.removed) removed += 1;
        else archived += 1;
      }
      return { removed, archived };
    };
    run()
      .then(({ removed, archived }) => {
        const parts = [
          removed ? `${removed} deleted` : "",
          archived ? `${archived} archived because they are on past orders` : "",
        ].filter(Boolean);
        toast.success(parts.join(". ") + ".");
        refreshCatalog();
        setSelectedIds([]);
        setConfirmBulk(false);
        setEdit(null);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
      .finally(() => setBusy(false));
  };
  return (
    <>
      <div className="category-tabs">
        {["Products", "Categories", "Brands"].map((t) => (
          <Button
            key={t}
            variant="ghost"
            className={tab === t ? "tab-selected" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      <div className="panel">
        <div className="table-toolbar">
          <SearchField value={query} onChange={setQuery} placeholder="Search products or SKU…" />
          {tab === "Products" && selectedIds.length > 0 ? (
            confirmBulk ? (
              <Button variant="dangerSolid" disabled={busy} onClick={removeSelected}>
                {busy ? "Deleting…" : `Confirm delete (${selectedIds.length})`}
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setConfirmBulk(true)}>
                Delete selected ({selectedIds.length})
              </Button>
            )
          ) : null}
        </div>
        {tab === "Products" ? (
          <>
            <div className="category-tabs catalog-filters">
              {[
                ["all", "All"],
                ["active", "Active"],
                ["draft", "Draft"],
                ["archived", "Archived"],
              ].map(([value, label]) => (
                <Button key={value} variant="ghost" className={status === value ? "tab-selected" : ""} onClick={() => setStatus(value)}>
                  {label}
                </Button>
              ))}
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Select all products"
                        checked={visible.length > 0 && visible.every((item) => selectedIds.includes(item.id))}
                        onChange={(event) => {
                          const ids = visible.map((item) => item.id);
                          setSelectedIds((current) =>
                            event.target.checked ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)),
                          );
                          setConfirmBulk(false);
                        }}
                      />
                    </th>
                    <th>Product</th>
                    <th>Wholesale</th>
                    <th>Suggested retail</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={7}>{products.isLoading ? "Loading…" : "No products in this list."}</td>
                    </tr>
                  ) : (
                    visible.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.name}`}
                            checked={selectedIds.includes(item.id)}
                            onChange={(event) => {
                              setSelectedIds((current) =>
                                event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id),
                              );
                              setConfirmBulk(false);
                            }}
                          />
                        </td>
                        <td>
                          <div className="product-cell">
                            {item.imagePath ? <img src={item.imagePath} alt="" /> : <span className="product-photo-fallback" />}
                            <span>
                              {item.name}
                              <small>
                                {item.sku || "No SKU"}
                                {item.categoryName ? ` · ${item.categoryName}` : ""}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td>{money((item.wholesaleFromMinor ?? 0) / 100)}</td>
                        <td>{money((item.suggestedRetailMinor ?? 0) / 100)}</td>
                        <td>{item.availableQuantity}</td>
                        <td>
                          <Status status={titleStatus(item.status)} />
                        </td>
                        <td className="row-actions">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setError("");
                              setConfirmDelete(false);
                              setEdit(item.id);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant={confirmRow === item.id ? "dangerSolid" : "danger"}
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              if (confirmRow !== item.id) {
                                setConfirmRow(item.id);
                                return;
                              }
                              removeProduct(item);
                            }}
                          >
                            {confirmRow === item.id ? "Confirm" : "Delete"}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <NameRecords
            kind={tab === "Categories" ? "category" : "brand"}
            rows={tab === "Categories" ? categories.data ?? [] : brands.data ?? []}
            loading={tab === "Categories" ? categories.isLoading : brands.isLoading}
          />
        )}
      </div>
      {product && (
        <Modal
          title={`Edit ${product.name}`}
          onClose={() => {
            setEdit(null);
            setConfirmDelete(false);
          }}
        >
          <form
            key={product.id}
            onSubmit={(event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              const pounds = (name: string) => Math.round(Number(form.get(name)) * 100);
              const photo = form.get("photo");
              setBusy(true);
              setError("");
              const run = async () => {
                await apiFetch(`/admin/products/${product.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    name: String(form.get("name") ?? ""),
                    description: String(form.get("description") ?? ""),
                    categoryId: String(form.get("categoryId") ?? "") || null,
                    brandId: String(form.get("brandId") ?? "") || null,
                    packingNotes: String(form.get("packingNotes") ?? "") || null,
                    status: String(form.get("status") ?? "active"),
                    ...(product.variantId ? { variantId: product.variantId } : {}),
                    sku: String(form.get("sku") ?? ""),
                    wholesalePriceMinor: pounds("wholesale"),
                    suggestedRetailMinor: pounds("retail"),
                  }),
                });
                if (photo instanceof File && photo.size > 0) await saveProductPhoto(product.id, photo);
              };
              run()
                .then(() => {
                  toast.success("Product saved.");
                  refreshCatalog();
                  setEdit(null);
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Product name</label>
                <input name="name" defaultValue={product.name} required />
              </div>
              <div className="field">
                <label>SKU</label>
                <input name="sku" defaultValue={product.sku} required />
              </div>
              <div className="field">
                <label>Category</label>
                <select name="categoryId" defaultValue={product.categoryId ?? ""}>
                  <option value="">No category</option>
                  {(categories.data ?? []).map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Brand</label>
                <select name="brandId" defaultValue={product.brandId ?? ""}>
                  <option value="">No brand</option>
                  {(brands.data ?? []).map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Wholesale price (£)</label>
                <input name="wholesale" type="number" step="0.01" min="0" defaultValue={((product.wholesaleFromMinor ?? 0) / 100).toFixed(2)} required />
              </div>
              <div className="field">
                <label>Suggested retail price (£)</label>
                <input name="retail" type="number" step="0.01" min="0" defaultValue={((product.suggestedRetailMinor ?? 0) / 100).toFixed(2)} required />
              </div>
            </div>
            <div className="field mt-5">
              <label>Description</label>
              <textarea name="description" defaultValue={product.description ?? ""} />
            </div>
            <div className="field">
              <label>Packing note for the warehouse</label>
              <textarea name="packingNotes" defaultValue={product.packingNotes ?? ""} />
            </div>
            <div className="field">
              <label>Replace photo</label>
              <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
            </div>
            <div className="field">
              <label>Status</label>
              <select name="status" defaultValue={product.status}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            {error ? <p className="form-note">{error}</p> : null}
            <div className="quick-actions">
              <Button disabled={busy}>{busy ? "Saving…" : "Save product"}</Button>
              <Button
                type="button"
                variant={confirmDelete ? "dangerSolid" : "danger"}
                disabled={busy}
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  removeProduct(product);
                }}
              >
                {confirmDelete ? "Confirm delete" : "Delete"}
              </Button>
            </div>
            {confirmDelete ? (
              <p className="form-note">
                Delete removes a product that has never been ordered. A product already on an order is archived instead, so the old order stays readable.
              </p>
            ) : null}
          </form>
        </Modal>
      )}
    </>
  );
}
function ProductForm() {
  const queryClient = useQueryClient();
  const categories = useRecords<{ id: string; name: string }[]>("/catalog/categories");
  const brands = useRecords<{ id: string; name: string }[]>("/catalog/brands");
  const warehouses = useRecords<{ id: string; name: string }[]>("/admin/warehouses");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Add a product</h3>
      </div>
      <div className="panel-body">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            const pounds = (name: string) => Math.round(Number(data.get(name)) * 100);
            setBusy(true);
            setError("");
            const photo = data.get("photo");
            const opening = Number(data.get("opening") ?? 0);
            const warehouseId = String(data.get("warehouseId") ?? "");
            void apiFetch<{ data: { id: string; variantId: string } }>("/admin/products", {
              method: "POST",
              body: JSON.stringify({
                name: String(data.get("name") ?? ""),
                sku: String(data.get("sku") ?? ""),
                description: String(data.get("description") ?? ""),
                packingNotes: String(data.get("packingNotes") ?? "") || null,
                variantName: String(data.get("variantName") ?? "Default") || "Default",
                categoryId: String(data.get("categoryId") ?? "") || null,
                brandId: String(data.get("brandId") ?? "") || null,
                status: String(data.get("status") ?? "active"),
                wholesalePriceMinor: pounds("wholesale"),
                suggestedRetailMinor: pounds("retail"),
              }),
            })
              .then(async (created) => {
                if (photo instanceof File && photo.size > 0) await saveProductPhoto(created.data.id, photo);
                if (opening > 0 && warehouseId) {
                  await apiFetch("/inventory/receipts", {
                    method: "POST",
                    body: JSON.stringify({
                      warehouseId,
                      variantId: created.data.variantId,
                      quantity: opening,
                      reason: "Opening stock",
                    }),
                  });
                }
                toast.success("Product added.");
                form.reset();
                void queryClient.invalidateQueries({ queryKey: ["catalog"] });
                void queryClient.invalidateQueries({ queryKey: ["records", "/admin/catalog"] });
              })
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
              .finally(() => setBusy(false));
          }}
        >
          <div className="form-grid">
            <div className="field">
              <label>Product name</label>
              <input name="name" required />
            </div>
            <div className="field">
              <label>SKU</label>
              <input name="sku" required />
            </div>
            <div className="field">
              <label>Category</label>
              <select name="categoryId" defaultValue="">
                <option value="">No category</option>
                {(categories.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Brand</label>
              <select name="brandId" defaultValue="">
                <option value="">No brand</option>
                {(brands.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Wholesale price (£)</label>
              <input name="wholesale" type="number" min="0" step="0.01" required />
            </div>
            <div className="field">
              <label>Suggested retail price (£)</label>
              <input name="retail" type="number" min="0" step="0.01" required />
            </div>
            <div className="field">
              <label>Variant name</label>
              <input name="variantName" defaultValue="Default" />
            </div>
            <div className="field">
              <label>Status</label>
              <select name="status" defaultValue="active">
                <option value="active">Active</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <div className="field">
              <label>Opening stock</label>
              <input name="opening" type="number" min="0" step="1" defaultValue="0" />
            </div>
            <div className="field">
              <label>Warehouse for that stock</label>
              <select name="warehouseId" defaultValue={(warehouses.data ?? [])[0]?.id ?? ""}>
                <option value="">No opening stock</option>
                {(warehouses.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field mt-5">
            <label>Description</label>
            <textarea name="description" />
          </div>
          <div className="field">
            <label>Packing note for the warehouse</label>
            <textarea name="packingNotes" />
          </div>
          <div className="field">
            <label>Photo</label>
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
          </div>
          {error ? <p className="form-note">{error}</p> : null}
          <Button disabled={busy}>{busy ? "Saving…" : "Save product"}</Button>
        </form>
      </div>
    </section>
  );
}
function BusinessProfile() {
  const { account } = useAccount();
  const queryClient = useQueryClient();
  const reseller = account?.reseller;
  const [error, setError] = useState("");
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Business profile</h3>
        {reseller ? <Status status={titleStatus(reseller.status)} /> : null}
      </div>
      <div className="panel-body">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setError("");
            void apiFetch("/me/reseller-profile", {
              method: "PUT",
              body: JSON.stringify({
                businessName: String(data.get("businessName") ?? ""),
                contactName: String(data.get("contactName") ?? ""),
                phone: String(data.get("phone") ?? "") || null,
                brandName: String(data.get("brandName") ?? "") || null,
                brandingDetails: String(data.get("brandingDetails") ?? "") || null,
              }),
            })
              .then(() => {
                toast.success("Business profile saved.");
                void queryClient.invalidateQueries({ queryKey: ["me"] });
              })
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."));
          }}
        >
          <div className="form-grid">
            <div className="field">
              <label>Business name</label>
              <input name="businessName" required defaultValue={reseller?.businessName ?? ""} />
            </div>
            <div className="field">
              <label>Contact name</label>
              <input name="contactName" required defaultValue={reseller?.contactName ?? ""} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input name="phone" defaultValue={reseller?.phone ?? ""} />
            </div>
            <div className="field">
              <label>Brand shown to your customer</label>
              <input name="brandName" defaultValue={reseller?.brandName ?? ""} />
            </div>
          </div>
          <div className="field mt-5">
            <label>Packing note for the warehouse</label>
            <textarea name="brandingDetails" defaultValue={reseller?.brandingDetails ?? ""} />
          </div>
          {error ? <p className="form-note">{error}</p> : null}
          <Button className="mt-5">Save business profile</Button>
        </form>
      </div>
    </section>
  );
}
function AddressBook() {
  const queryClient = useQueryClient();
  const addresses = useRecords<
    { id: string; label: string; recipientName: string; line1: string; city: string; postalCode: string; isDefault: boolean }[]
  >("/me/addresses");
  const [error, setError] = useState("");
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>Saved addresses</h3>
        </div>
        <div className="panel-body">
          {(addresses.data ?? []).length === 0 ? (
            <p>{addresses.isError ? "Addresses are available once your reseller account is approved." : addresses.isLoading ? "Loading…" : "No saved addresses yet."}</p>
          ) : (
            addresses.data?.map((address) => (
              <div className="address-card" key={address.id}>
                {address.isDefault ? <Status status="Default address" /> : null}
                <h3>{address.label || address.recipientName}</h3>
                <p>
                  {address.recipientName}
                  <br />
                  {address.line1}
                  <br />
                  {address.city} · {address.postalCode}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Add an address</h3>
        </div>
        <div className="panel-body">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              setError("");
              void apiFetch("/me/addresses", {
                method: "POST",
                body: JSON.stringify({
                  label: String(data.get("label") ?? ""),
                  recipientName: String(data.get("recipientName") ?? ""),
                  phone: String(data.get("phone") ?? "") || null,
                  line1: String(data.get("line1") ?? ""),
                  city: String(data.get("city") ?? ""),
                  postalCode: String(data.get("postalCode") ?? ""),
                  countryCode: "GB",
                  isDefault: data.get("isDefault") === "on",
                }),
              })
                .then(() => {
                  toast.success("Address saved.");
                  form.reset();
                  void queryClient.invalidateQueries({ queryKey: ["records", "/me/addresses"] });
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Label</label>
                <input name="label" placeholder="Warehouse or shop" />
              </div>
              <div className="field">
                <label>Recipient</label>
                <input name="recipientName" required />
              </div>
              <div className="field">
                <label>Phone</label>
                <input name="phone" />
              </div>
              <div className="field form-full">
                <label>Address line</label>
                <input name="line1" required />
              </div>
              <div className="field">
                <label>Town / city</label>
                <input name="city" required />
              </div>
              <div className="field">
                <label>Postcode</label>
                <input name="postalCode" required />
              </div>
            </div>
            <label className="check-field">
              <input name="isDefault" type="checkbox" />
              Use as the default address
            </label>
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="mt-5">Save address</Button>
          </form>
        </div>
      </section>
    </div>
  );
}
function ReturnsList() {
  const requests = useRecords<FulfillmentRow[]>("/fulfillment-requests");
  const rows = (requests.data ?? []).filter((row) => row.status === "returned" || row.status === "failed_delivery");
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Returns and failed deliveries</h3>
      </div>
      <div className="panel-body">
        <p className="form-note">A return does not put the stock back on the shelf and does not refund the wholesale payment.</p>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Recipient</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4}>{requests.isLoading ? "Loading…" : "No returns or failed deliveries."}</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.resellerOrderReference}</td>
                  <td>
                    {row.recipientName}
                    <small>
                      {row.city} {row.postalCode}
                    </small>
                  </td>
                  <td>
                    <Status status={titleStatus(row.status)} />
                  </td>
                  <td>{ukDate(row.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function WarehouseDesk() {
  const queryClient = useQueryClient();
  const warehouses = useRecords<{ id: string; code: string; name: string; city: string | null; postalCode: string | null; isDefault: boolean }[]>("/admin/warehouses");
  const couriers = useRecords<{ id: string; name: string; code: string; isActive: boolean }[]>("/admin/couriers");
  const [error, setError] = useState("");
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>Warehouses</h3>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Location</th>
              </tr>
            </thead>
            <tbody>
              {(warehouses.data ?? []).map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.name} {row.isDefault ? <Status status="Default" /> : null}
                  </td>
                  <td>{row.code}</td>
                  <td>
                    {row.city} {row.postalCode}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel-body">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              setError("");
              void apiFetch("/admin/warehouses", {
                method: "POST",
                body: JSON.stringify({
                  code: String(data.get("code") ?? ""),
                  name: String(data.get("name") ?? ""),
                  line1: String(data.get("line1") ?? "") || null,
                  city: String(data.get("city") ?? "") || null,
                  postalCode: String(data.get("postalCode") ?? "") || null,
                  isDefault: false,
                }),
              })
                .then(() => {
                  toast.success("Warehouse saved.");
                  form.reset();
                  void queryClient.invalidateQueries({ queryKey: ["records", "/admin/warehouses"] });
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."));
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Name</label>
                <input name="name" required placeholder="RA Warehouse" />
              </div>
              <div className="field">
                <label>Code</label>
                <input name="code" required placeholder="RA" />
              </div>
              <div className="field">
                <label>Address</label>
                <input name="line1" />
              </div>
              <div className="field">
                <label>Town / city</label>
                <input name="city" />
              </div>
              <div className="field">
                <label>Postcode</label>
                <input name="postalCode" />
              </div>
            </div>
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="mt-5">Add warehouse</Button>
          </form>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Couriers</h3>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(couriers.data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={3}>{couriers.isLoading ? "Loading…" : "No couriers yet."}</td>
                </tr>
              ) : (
                couriers.data?.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.code}</td>
                    <td>
                      <Status status={row.isActive ? "Active" : "Inactive"} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="panel-body">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              void apiFetch("/admin/couriers", {
                method: "POST",
                body: JSON.stringify({
                  name: String(data.get("name") ?? ""),
                  code: String(data.get("code") ?? ""),
                  trackingUrlTemplate: String(data.get("tracking") ?? "") || null,
                  isActive: true,
                }),
              }).then(() => {
                toast.success("Courier saved.");
                form.reset();
                void queryClient.invalidateQueries({ queryKey: ["records", "/admin/couriers"] });
              });
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Name</label>
                <input name="name" required />
              </div>
              <div className="field">
                <label>Code</label>
                <input name="code" required />
              </div>
              <div className="field form-full">
                <label>Tracking URL</label>
                <input name="tracking" placeholder="https://example.com/track/{tracking}" />
              </div>
            </div>
            <Button className="mt-5">Add courier</Button>
          </form>
        </div>
      </section>
    </div>
  );
}
function ActivityList({ section }: { section: string }) {
  const movements = useRecords<
    { id: string; type: string; onHandDelta: number; sku: string; productName: string; warehouseName: string; createdAt: string; reason: string | null }[]
  >("/inventory/movements", section === "movements");
  const activity = useRecords<{ id: string; action: string; entityType: string; createdAt: string }[]>(
    "/admin/activity",
    section !== "movements",
  );
  const rows = section === "movements" ? movements.data ?? [] : activity.data ?? [];
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{section === "movements" ? "Stock movements" : "Activity"}</h3>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              <th>What happened</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3}>
                  {(section === "movements" ? movements.isLoading : activity.isLoading) ? "Loading…" : "Nothing recorded yet."}
                </td>
              </tr>
            ) : section === "movements" ? (
              movements.data?.map((row) => (
                <tr key={row.id}>
                  <td>{ukDate(row.createdAt)}</td>
                  <td>{titleStatus(row.type)}</td>
                  <td>
                    {row.productName || row.sku} {row.onHandDelta > 0 ? `+${row.onHandDelta}` : row.onHandDelta} · {row.warehouseName}
                  </td>
                </tr>
              ))
            ) : (
              activity.data?.map((row) => (
                <tr key={row.id}>
                  <td>{ukDate(row.createdAt)}</td>
                  <td>{titleStatus(row.action)}</td>
                  <td>{titleStatus(row.entityType)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function PortalProduct() {
  const { pathname } = useLocation();
  const id = decodeURIComponent(pathname.split("/").filter(Boolean)[2] ?? "");
  return <ProductDetail id={id} approved embedded />;
}
function PortalContent({ role, section }: { role: Role; section: string }) {
  if (!section) return <Overview role={role} />;
  if (section === "catalogue") return <Catalogue approved />;
  if (section === "product") return <PortalProduct />;
  if (section === "products") return <ProductManagement />;
  if (section === "create-fulfilment") return <FulfilmentWizard />;
  if (section === "fulfilment" || section === "tracking")
    return <OrdersTable role={role} section={section} />;
  if (section === "inventory" || section === "stock") return <Inventory role={role} />;
  if (section === "reservations" || section === "purchases")
    return <Purchases reservation={section === "reservations"} />;
  if (section === "payments") return <Payments role={role} />;
  if (section === "settings") return <SettingsScreen role={role} />;
  if (section === "resellers") return <Resellers />;
  if (["picking", "packing", "dispatch"].includes(section)) return <Operations section={section} />;
  if (section === "notifications") return <Notifications />;
  if (section === "services") return <ServiceSettings />;
  if (section === "add-product") return <ProductForm />;
  if (section === "profile") return <BusinessProfile />;
  if (section === "addresses") return <AddressBook />;
  if (section === "support")
    return (
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Contact the RA Reseller team</h3>
          </div>
          <div className="panel-body">
            <p>Send a message from the contact page. The team replies by email.</p>
            <PageLink to="/contact" variant="outline">
              Contact us <ArrowRight />
            </PageLink>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>Help & resources</h3>
          </div>
          <div className="panel-body">
            <p>Find answers about sourcing, stock and direct-to-customer fulfilment.</p>
            <PageLink to="/faq" variant="outline">
              Frequently asked questions <ArrowRight />
            </PageLink>
          </div>
        </section>
      </div>
    );
  if (section === "roles") return <StaffDesk />;
  if (section === "returns") return <ReturnsList />;
  if (section === "reports") return <Overview role="admin" />;
  if (section === "warehouses") return <WarehouseDesk />;
  return <ActivityList section={section} />;
}
