import { useState } from "react";
import { Link } from "./router";
import { ArrowRight, ChevronDown, Menu, Search, ShieldCheck, Truck, X } from "lucide-react";
import { Button } from "./button";
import { homeFor, useAccount } from "./account";
import { Brand, PageLink } from "./primitives";
import { useLiveCatalog } from "./live";
export function PublicShell({ children }: { children: React.ReactNode }) {
  const { categories } = useLiveCatalog();
  const { account } = useAccount();
  const portal = account ? homeFor(account) : "";
  const portalLabel =
    portal === "/admin" ? "Admin portal" : portal === "/warehouse" ? "Warehouse portal" : "Reseller portal";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  return (
    <>
      <div className="announcement">
        <span>
          <Truck size={14} /> UK-based sourcing. Direct-to-customer fulfilment.
        </span>
        <Link to="/how-it-works">
          Your next business partner <ArrowRight size={13} />
        </Link>
      </div>
      <header className="public-header">
        <div className="container header-inner">
          <Brand />
          <nav className={open ? "public-nav nav-open" : "public-nav"}>
            <div className="nav-products">
              <Link to="/products">
                Products <ChevronDown size={13} />
              </Link>
              <div className="product-menu">
                <Link to="/products">All products</Link>
                {categories
                  .filter((category) => category !== "All products")
                  .map((category) => (
                    <Link key={category} to="/products" search={{ category }}>
                      {category}
                    </Link>
                  ))}
              </div>
            </div>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/services">Fulfilment services</Link>
            <Link to="/about">About us</Link>
          </nav>
          <div className="header-actions">
            {account ? (
              <PageLink to={portal}>
                {portalLabel} <ArrowRight size={15} />
              </PageLink>
            ) : (
              <>
                <PageLink to="/login" variant="ghost">
                  Log in
                </PageLink>
                <PageLink to="/register">
                  Become a reseller <ArrowRight size={15} />
                </PageLink>
              </>
            )}
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Toggle menu"
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
      </header>
      {children}
      {account ? null : <section className="signup-band">
        <div className="container">
          <div>
            <span className="eyebrow">LET’S BUILD YOUR BUSINESS</span>
            <h2>Your next chapter starts here.</h2>
            <p>Find great products. Leave the fulfilment to us.</p>
          </div>
          <PageLink to="/register" variant="lime">
            Become a reseller <ArrowRight />
          </PageLink>
        </div>
      </section>}
      <footer>
        <div className="container footer-grid">
          <div>
            <Brand />
            <p>
              Your products. Your customers.
              <br />
              Our warehouse. One reliable partner.
            </p>
            <span className="footer-country">United Kingdom · GBP £</span>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/products">Product catalogue</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/services">Fulfilment services</Link>
            <Link to="/about">About RA Reseller</Link>
          </div>
          <div>
            <h4>Reseller resources</h4>
            {account ? (
              <Link to={portal}>{portalLabel}</Link>
            ) : (
              <>
                <Link to="/register">Become a reseller</Link>
                <Link to="/login">Reseller login</Link>
              </>
            )}
            <Link to="/faq">Frequently asked questions</Link>
            <Link to="/contact">Get in touch</Link>
          </div>
          <div>
            <h4>Stay in the loop</h4>
            <p>Product arrivals and sourcing updates.</p>
            <form
              className="newsletter"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery("");
                import("sonner").then(({ toast }) =>
                  toast.success("Subscription preview saved. No email has been sent."),
                );
              }}
            >
              <input
                aria-label="Newsletter email"
                type="email"
                placeholder="Your business email"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                required
              />
              <Button size="icon" aria-label="Subscribe">
                <ArrowRight />
              </Button>
            </form>
            <span className="footer-trust">
              <ShieldCheck size={16} /> Built for your business
            </span>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 RA Reseller. All rights reserved.</span>
          <div>
            <Link to="/terms">Terms & conditions</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to={account ? portal : "/login"}>{account ? portalLabel : "Portal access"}</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
export function SearchField({
  value,
  onChange,
  placeholder = "Search products, brands or SKU…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search-field">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <Button variant="ghost" size="icon" aria-label="Clear search" onClick={() => onChange("")}>
          <X size={14} />
        </Button>
      )}
    </div>
  );
}
