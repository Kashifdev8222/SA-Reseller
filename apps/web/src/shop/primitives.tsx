import { Link } from "./router";
import { ArrowUpRight, Box, Check, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { money, type Product } from "./platform";
export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" className={`brand ${inverse ? "brand-inverse" : ""}`}>
      <span className="brand-symbol">
        <svg width="35" height="38" viewBox="0 0 48 48" aria-hidden="true">
          <rect width="48" height="48" rx="12" fill={inverse ? "#ffffff" : "#111111"} />
          <path fill="#007782" d="M24 10.5 37.5 18.2 24 25.9 10.5 18.2 24 10.5Z" />
          <path fill={inverse ? "#111111" : "#ffffff"} d="M11.6 20.2 22.4 26.4v12.4L11.6 32.6V20.2Z" />
          <path
            fill={inverse ? "#111111" : "#ffffff"}
            opacity="0.78"
            d="M25.6 26.4 36.4 20.2v12.4L25.6 38.8V26.4Z"
          />
        </svg>
      </span>
      <span>
        RA<span className="brand-light">Reseller</span>
        <span className="brand-dot">.</span>
      </span>
    </Link>
  );
}
export function PageLink({
  to,
  children,
  variant = "default",
  className = "",
}: {
  to: string;
  children: React.ReactNode;
  variant?: "default" | "outline" | "secondary" | "ghost" | "lime" | "hero";
  className?: string;
}) {
  return (
    <Button asChild variant={variant} className={className}>
      <Link to={to}>{children}</Link>
    </Button>
  );
}
export function ProductImage({
  product,
  className = "",
}: {
  product: Product & { imageUrl?: string };
  className?: string;
}) {
  const src = product.imageUrl || "/catalog/steel-kettle.jpg";
  return <img className={className} src={src} alt={product.name} loading="lazy" />;
}
export function ProductCard({
  product,
  approved = false,
}: {
  product: Product;
  approved?: boolean;
}) {
  return (
    <article className="product-card">
      <Link
        to="/products/$id"
        params={{ id: product.id }}
        search={approved ? { preview: true } : {}}
        className="product-photo"
      >
        <ProductImage product={product} />
        <span className={`product-tag ${product.tag === "New arrival" ? "tag-new" : ""}`}>
          {product.tag}
        </span>
        <span className="product-open">
          <ArrowUpRight size={17} />
        </span>
      </Link>
      <div className="product-info">
        <span className="eyebrow">{product.category}</span>
        <Link
          to="/products/$id"
          params={{ id: product.id }}
          search={approved ? { preview: true } : {}}
          className="product-name"
        >
          {product.name}
        </Link>
        <div className="product-meta">
          <span>
            {approved ? (
              <>
                <strong>{money(product.price)}</strong> <small>wholesale</small>
              </>
            ) : (
              <>
                RRP <strong>{money(product.retail)}</strong>
              </>
            )}
          </span>
          <span className="stock-dot">{product.stock > 0 ? "In stock" : "Out of stock"}</span>
        </div>
        {approved && (
          <div className="product-reseller">
            <span>RRP {money(product.retail)}</span>
            <span>{product.stock} available</span>
          </div>
        )}
      </div>
    </article>
  );
}
export function Status({ status }: { status: string }) {
  const variant = /Delivered|Paid|Active|Approved|Completed|Picked/.test(status)
    ? "success"
    : /Awaiting|Pending|Low|Unconfirmed|Returned/.test(status)
      ? "warning"
      : /Cancelled|Failed|Damaged/.test(status)
        ? "danger"
        : "info";
  return (
    <span className={`status status-${variant}`}>
      <span />
      {status}
    </span>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <div className="eyebrow text-primary">{eyebrow}</div>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  description = "New items will appear here.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="empty">
      <Box />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
export function Crumb({ label }: { label: string }) {
  return (
    <div className="crumb">
      <Link to="/">Home</Link>
      <ChevronRight size={13} />
      <span>{label}</span>
    </div>
  );
}
export function CheckLine({ children }: { children: React.ReactNode }) {
  return (
    <span className="check-line">
      <Check size={15} />
      {children}
    </span>
  );
}
