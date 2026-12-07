import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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
import {
  nav,
  products,
  orders,
  money,
  prototypeResult,
  vatDefault,
  type Role,
} from "./platform";
import {
  Brand,
  PageLink,
  ProductCard,
  ProductImage,
  Status,
  Empty,
  SectionTitle,
} from "./primitives";
import { SearchField } from "./public-shell";
import { Catalogue } from "./catalogue";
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
                  className={`side-link ${section === n.section ? "active" : ""}`}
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
          <div className="portal-title">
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
              {role === "admin" && (
                <>
                  <Button variant="outline" onClick={() => downloadReport()}>
                    <ArrowDownToLine />
                    Export report
                  </Button>
                  <PageLink to="/admin/add-product">
                    <Plus />
                    Add product
                  </PageLink>
                </>
              )}
              {role === "warehouse" && (
                <PageLink to="/warehouse/fulfilment">
                  <PackageCheck />
                  Open task queue
                </PageLink>
              )}
            </div>
          </div>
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
            RA Reseller · Sample data workspace · No real business operations are performed.
          </div>
        </main>
      </div>
    </div>
  );
}
function downloadReport() {
  const blob = new Blob(
    [
      "RA Reseller — SAMPLE REPORT\nReference,Status,Service charges\n" +
        orders.map((o) => `${o.id},${o.status},${o.total}`).join("\n"),
    ],
    { type: "text/csv" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sa-reseller-sample-report.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Sample report downloaded.");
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
              <ProductCard product={p} approved key={p.id} />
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
          <Button variant="outline" size="sm" onClick={downloadReport}>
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
          e: role === "warehouse" ? row.warehouseName : row.available,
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
                <th>{role === "reseller" ? "Purchased" : "Warehouse"}</th>
                <th>{role === "reseller" ? "Allocated" : "Available"}</th>
                <th>{role === "reseller" ? "Committed" : "Reserved"}</th>
                <th>{role === "reseller" ? "Fulfilled" : "Allocated"}</th>
                <th>{role === "warehouse" ? "Location" : "Remaining"}</th>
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
          <DemoForm
            fields={[
              "Product SKU",
              "Adjustment quantity",
              "Warehouse location",
              "Reason for adjustment",
            ]}
            action="Save preview adjustment"
          />
        </Modal>
      )}
    </>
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
function DemoForm({
  fields,
  action = "Save changes",
  children,
}: {
  fields: string[];
  action?: string;
  children?: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        toast.success(prototypeResult(action));
      }}
    >
      <div className="form-grid">
        {fields.map((f) => (
          <div
            className={`field ${/Address|Description|instructions|Reason|Message/.test(f) ? "form-full" : ""}`}
            key={f}
          >
            <label>{f}</label>
            {/Description|Message|Reason/.test(f) ? (
              <textarea aria-label={f} required />
            ) : (
              <input
                aria-label={f}
                type={
                  f.toLowerCase().includes("email")
                    ? "email"
                    : /quantity|price|rate|Weight/.test(f)
                      ? "number"
                      : "text"
                }
                required={!/Optional/.test(f)}
              />
            )}
          </div>
        ))}
      </div>
      {children}
      <p className="form-note">
        Changes are for this preview only and are not saved to a production account.
      </p>
      <Button type="submit">
        <Check />
        {action}
      </Button>
    </form>
  );
}
function Purchases({ reservation = false }: { reservation?: boolean }) {
  const queryClient = useQueryClient();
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
      }))
    : (purchases.data ?? []).map((row) => ({
        id: row.id,
        product: row.productName,
        sku: "",
        quantity: row.quantity,
        extra: money(row.grossMinor / 100),
        status: titleStatus(row.status),
        when: ukDate(row.createdAt),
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
                      {row.product || "Product"}
                      <small>{row.sku}</small>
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
          <h3>{selected.product || "Product"}</h3>
          <p>
            Quantity {selected.quantity}
            <br />
            {selected.when}
          </p>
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
  const [proof, setProof] = useState(false);
  const [invoice, setInvoice] = useState<number | null>(null);
  const [verified, setVerified] = useState(false);
  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            Pending product charges
            <ShoppingCart />
          </div>
          <strong>£180.00</strong>
          <small>Sample wholesale purchase</small>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            Pending fulfilment charges
            <Truck />
          </div>
          <strong>£6.95</strong>
          <small>Packing & delivery · sample</small>
        </div>
        <div className="stat-card">
          <div className="stat-label">
            VAT status
            <ShieldCheck />
          </div>
          <strong>Unconfirmed</strong>
          <small>No rate or registration assumed</small>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <h3>Payments & invoices</h3>
          <Button onClick={() => setProof(true)}>
            <Plus />
            Submit payment proof
          </Button>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Charge type</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Issued</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[
                "Wholesale products",
                "Packing & delivery",
                "Wholesale products",
                "Packing & delivery",
              ].map((s, i) => (
                <tr key={i}>
                  <td>
                    INV-2026-{142 - i}
                    <small>PUR-{1084 - i}</small>
                  </td>
                  <td>{s}</td>
                  <td>{money(i % 2 ? 6.95 : 180)}</td>
                  <td>
                    <Status status={i === 0 ? "Awaiting Payment" : "Paid"} />
                  </td>
                  <td>03 Dec 2026</td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`View invoice INV-2026-${142 - i}`}
                      onClick={() => setInvoice(i)}
                    >
                      <ArrowDownToLine />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {invoice !== null && (
        <Modal
          title={`INV-2026-${142 - invoice} · Sample invoice`}
          onClose={() => setInvoice(null)}
        >
          <div className="preview-notice">
            Illustrative statement only — not a valid tax invoice.
          </div>
          <Brand />
          <p>
            Billed to Bennett Retail Ltd
            <br />
            Issued: 03 Dec 2026 · Reference: PUR-{1084 - invoice}
          </p>
          <div className="summary-line">
            <span>{invoice % 2 ? "Packing service" : "Wholesale product charges"}</span>
            <strong>{money(invoice % 2 ? 1.5 : 180)}</strong>
          </div>
          {invoice % 2 === 1 && (
            <div className="summary-line">
              <span>Delivery service</span>
              <strong>£5.45</strong>
            </div>
          )}
          <div className="summary-line">
            <span>VAT</span>
            <strong>Unconfirmed</strong>
          </div>
          <div className="summary-line total">
            <span>Illustrative subtotal</span>
            <strong>{money(invoice % 2 ? 6.95 : 180)}</strong>
          </div>
          <p className="form-note">No tax rate, payment or bank account is assumed.</p>
          <Status
            status={verified ? "Verified (preview)" : invoice === 0 ? "Awaiting Payment" : "Paid"}
          />
          {role === "admin" && (
            <>
              <h3 className="mt-6">Payment proof review</h3>
              <p>
                Sample bank transfer reference: BENNETT-PUR-1084
                <br />
                Supporting proof: not supplied in this sample.
              </p>
              <div className="quick-actions">
                <Button
                  onClick={() => {
                    setVerified(true);
                    toast.info(prototypeResult("Payment verification"));
                  }}
                >
                  Confirm in preview
                </Button>
                <Button
                  variant="outline"
                  onClick={() => toast.info(prototypeResult("Payment rejection"))}
                >
                  Reject in preview
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
      {proof && (
        <Modal title="Submit payment proof" onClose={() => setProof(false)}>
          <div className="preview-notice">
            No payment is taken. Bank details and verification requirements will be configured
            later.
          </div>
          <DemoForm
            fields={["Invoice reference", "Bank transfer reference", "Amount paid"]}
            action="Submit preview proof"
          >
            <div className="field mt-5">
              <label>Payment proof</label>
              <input type="file" aria-label="Payment proof" accept="image/*,.pdf" required />
            </div>
          </DemoForm>
        </Modal>
      )}
    </>
  );
}
function SettingsScreen({ role }: { role: Role }) {
  const [vat, setVat] = useState(vatDefault.status);
  return (
    <div className="settings-grid">
      <section className="panel">
        <div className="panel-head">
          <h3>{role === "admin" ? "VAT configuration" : "Account settings"}</h3>
        </div>
        <div className="panel-body">
          {role === "admin" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success(prototypeResult("VAT configuration"));
              }}
            >
              <div className="field">
                <label>VAT registration status</label>
                <select value={vat} onChange={(e) => setVat(e.target.value)}>
                  <option>Unconfirmed</option>
                  <option>Not registered</option>
                  <option>Registered</option>
                </select>
              </div>
              {vat === "Registered" && (
                <>
                  <div className="field">
                    <label>VAT number</label>
                    <input aria-label="VAT number" placeholder="Enter verified VAT number" />
                  </div>
                  <div className="field">
                    <label>VAT rate (%)</label>
                    <input aria-label="VAT rate" type="number" placeholder="Set approved rate" />
                  </div>
                </>
              )}
              <div className="field">
                <label>Price entry mode</label>
                <select>
                  <option>Unconfirmed</option>
                  <option>VAT exclusive</option>
                  <option>VAT inclusive</option>
                </select>
              </div>
              <p className="form-note">
                No VAT rate or registration is assumed. This preview is not tax advice.
              </p>
              <Button>Save preview configuration</Button>
            </form>
          ) : (
            <DemoForm
              fields={["Full name", "Email address", "Phone number"]}
              action="Update profile"
            />
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>{role === "admin" ? "Platform policies" : "Preferences & security"}</h3>
        </div>
        <div className="panel-body">
          {(role === "admin"
            ? [
                "Reservation duration",
                "Storage fees",
                "Cancellation eligibility",
                "Minimum order",
                "Payment verification",
                "Recipient data retention",
              ]
            : ["Order status updates", "Product arrival notifications", "Payment reminders"]
          ).map((l) =>
            role === "admin" ? (
              <div className="field" key={l}>
                <label>{l}</label>
                <select aria-label={l}>
                  <option>Awaiting business approval</option>
                  <option>Configure in production</option>
                </select>
              </div>
            ) : (
              <label className="check-field" key={l}>
                <input type="checkbox" defaultChecked />
                {l}
              </label>
            ),
          )}
          <Button variant="outline" onClick={() => toast.success(prototypeResult("Preferences"))}>
            Save preferences
          </Button>
        </div>
      </section>
    </div>
  );
}
function Resellers() {
  const queryClient = useQueryClient();
  const resellers = useRecords<ResellerRow[]>("/admin/resellers?limit=100");
  const [selected, setSelected] = useState<string | null>(null);
  const rows = resellers.data ?? [];
  const current = rows.find((row) => row.id === selected);
  const pending = rows.filter((row) => row.status === "pending").length;
  const review = (id: string, action: "approve" | "reject") => {
    void apiFetch(`/admin/resellers/${id}/${action}`, { method: "POST" })
      .then(() => {
        toast.success(action === "approve" ? "Reseller approved." : "Reseller declined.");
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
                <th>Business</th>
                <th>Contact</th>
                <th>Joined</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No reseller accounts yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.businessName}</strong>
                      <small>{row.email}</small>
                    </td>
                    <td>{row.contactName}</td>
                    <td>United Kingdom</td>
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
          <h3>{current.contactName}</h3>
          <p>
            {current.email}
            <br />
            Status: {titleStatus(current.status)}
          </p>
          <div className="quick-actions">
            <Button onClick={() => review(current.id, "approve")}>
              <Check />
              Approve
            </Button>
            <Button variant="outline" onClick={() => review(current.id, "reject")}>
              Decline
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Operations({ section }: { section: string }) {
  const [picked, setPicked] = useState(false);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);
  const checklist = [
    "Correct products and quantities",
    "Products inspected for damage",
    "Protective packaging added",
    "Blind packaging confirmed",
    "Delivery label attached",
  ];
  return (
    <div className="operational-grid">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>
              FUL-2046 ·{" "}
              {section === "picking"
                ? "Picking task"
                : section === "packing"
                  ? "Packing task"
                  : "Dispatch task"}
            </h3>
            <p>SHOP-1840 · Deliver to customer</p>
          </div>
          <Status
            status={
              completed
                ? "Completed"
                : section === "picking"
                  ? "Ready for Picking"
                  : section === "packing"
                    ? "Packing"
                    : "Ready for Dispatch"
            }
          />
        </div>
        <div className="panel-body">
          {section === "picking" ? (
            <>
              <h3>Pick list</h3>
              {products.slice(0, 2).map((p, i) => (
                <div className="workflow-product" key={p.id}>
                  <ProductImage product={p} />
                  <div>
                    <h4>{p.name}</h4>
                    <small>
                      {p.sku} · Location A-{i + 1}, Shelf 03
                    </small>
                    <p className="form-note">Required quantity: {i + 1}</p>
                  </div>
                  <label className="check-field">
                    <input
                      type="checkbox"
                      aria-label={`Picked ${p.name}`}
                      onChange={(e) => setChecks({ ...checks, [p.id]: e.target.checked })}
                    />
                    Picked
                  </label>
                </div>
              ))}
              <div className={`progress-track`}>
                <div
                  className={`progress-fill ${Object.values(checks).filter(Boolean).length === 2 ? "progress-full" : Object.values(checks).some(Boolean) ? "progress-half" : ""}`}
                />
              </div>
              <p className="form-note">
                {Object.values(checks).filter(Boolean).length} of 2 product lines picked
              </p>
              <Button
                disabled={!products.slice(0, 2).every((p) => checks[p.id])}
                onClick={() => {
                  setPicked(true);
                  setCompleted(true);
                  toast.success(prototypeResult("Picking completion"));
                }}
              >
                <Check />
                Complete picking
              </Button>
              {picked && (
                <div className="quick-actions">
                  <PageLink to="/warehouse/packing" variant="outline">
                    Continue to packing <ArrowRight />
                  </PageLink>
                </div>
              )}
            </>
          ) : section === "packing" ? (
            <>
              <div className="preview-notice">
                <ShieldCheck size={17} />
                Blind packaging · No supplier branding or wholesale invoice.
              </div>
              <div className="checklist">
                {checklist.map((l) => (
                  <label key={l}>
                    <input
                      type="checkbox"
                      onChange={(e) => setChecks({ ...checks, [l]: e.target.checked })}
                    />
                    {l}
                  </label>
                ))}
              </div>
              <div className="field mt-5">
                <label>Packaging type</label>
                <select>
                  <option>Recyclable protective box</option>
                  <option>Padded mailer</option>
                  <option>Gift packaging</option>
                </select>
              </div>
              <Button
                disabled={!checklist.every((c) => checks[c])}
                onClick={() => {
                  setCompleted(true);
                  toast.success(prototypeResult("Packing completion"));
                }}
              >
                <PackageCheck />
                Complete packing
              </Button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCompleted(true);
                toast.success(prototypeResult("Dispatch confirmation"));
              }}
            >
              <div className="field">
                <label>Courier</label>
                <select>
                  <option>Royal Mail (sample)</option>
                  <option>DPD (sample)</option>
                  <option>Other configured courier</option>
                </select>
              </div>
              <div className="field">
                <label>Tracking number</label>
                <input
                  required
                  aria-label="Tracking number"
                  placeholder="Enter shipment tracking number"
                />
              </div>
              <div className="field">
                <label>Dispatch notes</label>
                <textarea aria-label="Dispatch notes" />
              </div>
              <Button>
                <Truck />
                Confirm preview dispatch
              </Button>
            </form>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h3>Delivery & task information</h3>
        </div>
        <div className="panel-body">
          <h3>Noah Williams</h3>
          <p>
            12 Harbour Street
            <br />
            Bristol
            <br />
            BS1 4ST · United Kingdom
          </p>
          <div className="summary-line">
            <span>Destination</span>
            <strong>Customer</strong>
          </div>
          <div className="summary-line">
            <span>Assigned to</span>
            <strong>Alex Morgan</strong>
          </div>
          <div className="summary-line">
            <span>Order reference</span>
            <strong>SHOP-1840</strong>
          </div>
          <p className="form-note">
            Special instructions: leave with reception if recipient is unavailable.
          </p>
          <div className="preview-notice">
            Operational preview only. No real stock movement or shipment is created.
          </div>
        </div>
      </section>
    </div>
  );
}
function ServiceSettings() {
  return (
    <div className="settings-grid">
      {["Packing services", "Delivery services", "Courier configuration", "Pricing rules"].map(
        (t) => (
          <section className="panel" key={t}>
            <div className="panel-head">
              <h3>{t}</h3>
            </div>
            <div className="panel-body">
              <DemoForm
                fields={
                  t === "Pricing rules"
                    ? [
                        "Rule name",
                        "Destination",
                        "Weight threshold",
                        "Quantity threshold",
                        "Optional charge",
                      ]
                    : t === "Courier configuration"
                      ? ["Courier name", "Service code", "Tracking URL"]
                      : ["Service name", "Description", "Optional charge"]
                }
                action="Save preview service"
              >
                <label className="check-field">
                  <input type="checkbox" />
                  Available to resellers
                </label>
                <div className="field">
                  <label>Pricing basis</label>
                  <select>
                    <option>Not configured</option>
                    <option>Per shipment</option>
                    <option>Weight based</option>
                    <option>Quantity based</option>
                    <option>Destination based</option>
                  </select>
                </div>
              </DemoForm>
            </div>
          </section>
        ),
      )}
    </div>
  );
}
function Notifications() {
  const [read, setRead] = useState(false);
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{read ? "All notifications read" : "Recent notifications"}</h3>
        <Button variant="outline" size="sm" onClick={() => setRead(true)}>
          <Check />
          Mark all read
        </Button>
      </div>
      {[
        "Your order FUL-2048 is on its way",
        "New products have arrived",
        "Sample payment confirmed",
        "FUL-2047 is being packed",
      ].map((t, i) => (
        <div className="notice-list" key={t}>
          <Bell size={19} />
          <div>
            <h4>{t}</h4>
            <p>
              {i === 1
                ? "Discover the latest additions to the catalogue."
                : "An update is available in your workspace."}
            </p>
            <small>04 Dec 2026 · {read ? "Read" : "New"}</small>
          </div>
        </div>
      ))}
    </section>
  );
}
function ProductManagement() {
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [tab, setTab] = useState("Products");
  const { products: liveProducts } = useLiveCatalog();
  const product = liveProducts.find((p) => p.id === edit);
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
          <PageLink to="/admin/add-product">
            <Plus />
            Add product
          </PageLink>
        </div>
        {tab === "Products" ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Wholesale</th>
                  <th>Suggested retail</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {liveProducts
                  .filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(query.toLowerCase()))
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="product-cell">
                          <ProductImage product={p} />
                          <span>
                            {p.name}
                            <small>{p.sku}</small>
                          </span>
                        </div>
                      </td>
                      <td>{money(p.price)}</td>
                      <td>{money(p.retail)}</td>
                      <td>{p.stock}</td>
                      <td>
                        <Status status="Active" />
                      </td>
                      <td>
                        <Button variant="outline" size="sm" onClick={() => setEdit(p.id)}>
                          Edit product
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel-body">
            {liveProducts.map((p) => (
              <div className="summary-line" key={p.id}>
                <strong>{tab === "Categories" ? p.category : p.brand}</strong>
                <Status status="Active" />
              </div>
            ))}
          </div>
        )}
      </div>
      {product && (
        <Modal title={`Edit ${product.name}`} onClose={() => setEdit(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              toast.info(prototypeResult("Product update"));
              setEdit(null);
            }}
          >
            <div className="form-grid">
              {[
                { label: "Product name", value: product.name },
                { label: "SKU", value: product.sku },
                { label: "Brand", value: product.brand },
                { label: "Category", value: product.category },
                { label: "Wholesale price (£)", value: product.price },
                { label: "Suggested retail price (£)", value: product.retail },
              ].map((f) => (
                <div className="field" key={f.label}>
                  <label>{f.label}</label>
                  <input aria-label={f.label} defaultValue={f.value} required />
                </div>
              ))}
            </div>
            <div className="field mt-5">
              <label>Description</label>
              <textarea defaultValue={product.description} />
            </div>
            <div className="field">
              <label>Product gallery</label>
              <input type="file" accept="image/*" multiple />
            </div>
            <div className="field">
              <label>Status</label>
              <select>
                <option>Active</option>
                <option>Draft</option>
                <option>Archived</option>
              </select>
            </div>
            <Button>Save preview product</Button>
            <p className="form-note">No real product or inventory record is changed.</p>
          </form>
        </Modal>
      )}
    </>
  );
}
function PortalContent({ role, section }: { role: Role; section: string }) {
  if (!section) return <Overview role={role} />;
  if (section === "catalogue") return <Catalogue approved />;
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
  if (section === "add-product")
    return (
      <section className="panel">
        <div className="panel-head">
          <h3>Product information</h3>
        </div>
        <div className="panel-body">
          <DemoForm
            fields={[
              "Product name",
              "SKU",
              "Brand",
              "Category",
              "Description",
              "Wholesale price (£)",
              "Suggested retail price (£)",
              "Variant name",
              "Variant value",
            ]}
            action="Save preview product"
          >
            <div className="field mt-5">
              <label>Product images</label>
              <input type="file" multiple accept="image/*" aria-label="Product images" />
            </div>
            <div className="field">
              <label>Product status</label>
              <select>
                <option>Draft</option>
                <option>Active</option>
                <option>Archived</option>
              </select>
            </div>
          </DemoForm>
        </div>
      </section>
    );
  if (section === "profile")
    return (
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Business information</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={[
                "Business name",
                "Company registration number",
                "Business email",
                "Phone number",
                "Website",
                "Business address",
                "Town / city",
                "UK postcode",
              ]}
            />
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>Personal profile</h3>
          </div>
          <div className="panel-body">
            <DemoForm fields={["Full name", "Email address", "Phone number"]} />
          </div>
        </section>
      </div>
    );
  if (section === "addresses")
    return (
      <div className="settings-grid">
        <div className="address-card">
          <Status status="Default address" />
          <h3 className="mt-4">Bennett Retail Ltd</h3>
          <p>
            James Bennett
            <br />
            24 King Street
            <br />
            Manchester · M2 6AY
            <br />
            United Kingdom
          </p>
        </div>
        <section className="panel">
          <div className="panel-head">
            <h3>Add saved address</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={[
                "Address label",
                "Full name",
                "Phone number",
                "Address line 1",
                "Town / city",
                "UK postcode",
              ]}
              action="Save preview address"
            />
          </div>
        </section>
      </div>
    );
  if (section === "support")
    return (
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Contact the RA Reseller team</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={["Subject", "Order reference", "Message"]}
              action="Submit preview enquiry"
            />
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
  if (section === "roles")
    return (
      <section className="panel">
        <div className="panel-head">
          <h3>Role configuration</h3>
          <Status status="Permissions unconfirmed" />
        </div>
        <div className="panel-body">
          <div className="preview-notice">
            These controls are visual only. Actual permissions will be enforced in the production
            platform.
          </div>
          {["Administrator", "Reseller", "Warehouse staff"].map((r) => (
            <div className="summary-line" key={r}>
              <strong>{r}</strong>
              <select className="field-select" aria-label={`${r} permissions`}>
                <option>Awaiting approval</option>
                <option>Custom configuration</option>
              </select>
            </div>
          ))}
          <Button
            className="mt-5"
            onClick={() => toast.info(prototypeResult("Role configuration"))}
          >
            Save preview roles
          </Button>
        </div>
      </section>
    );
  if (section === "returns")
    return (
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Returns & exceptions</h3>
          </div>
          <div className="panel-body">
            <Status status="Returned" />
            <h3 className="mt-4">FUL-2038 · Recipient unavailable</h3>
            <p>1 × Nordic Electric Kettle · Inspection pending</p>
            <DemoForm
              fields={["Inspection notes", "Product SKU", "Quantity"]}
              action="Save preview inspection"
            >
              <div className="field">
                <label>Disposition</label>
                <select>
                  <option>Awaiting decision</option>
                  <option>Restock request</option>
                  <option>Write-off request</option>
                </select>
              </div>
            </DemoForm>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>Report an exception</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={["Fulfilment reference", "Exception type", "Description"]}
              action="Report preview exception"
            />
          </div>
        </section>
      </div>
    );
  if (section === "reports")
    return (
      <>
        <Overview role="admin" />
        <Button variant="outline" onClick={downloadReport}>
          <ArrowDownToLine />
          Download sample financial report
        </Button>
      </>
    );
  if (section === "warehouses")
    return (
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Warehouse information</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={[
                "Warehouse name",
                "Warehouse address",
                "Town / city",
                "UK postcode",
                "Contact name",
                "Phone number",
              ]}
              action="Save preview warehouse"
            />
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h3>Courier information</h3>
          </div>
          <div className="panel-body">
            <DemoForm
              fields={["Courier name", "Service code", "Tracking URL"]}
              action="Save preview courier"
            />
          </div>
        </section>
      </div>
    );
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{section === "movements" ? "Stock movement history" : "Platform activity log"}</h3>
        <span className="form-note">Sample operational records</span>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Action</th>
              <th>Product / context</th>
              <th>Staff member</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {[
              "Stock received",
              "Picking completed",
              "Order packed",
              "Shipment dispatched",
              "Inventory inspected",
            ].map((a, i) => (
              <tr key={a}>
                <td>ACT-{1248 - i}</td>
                <td>{a}</td>
                <td>{products[i]?.sku}</td>
                <td>Alex Morgan</td>
                <td>04 Dec 2026 · 10:{42 - i * 5}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
