import { useState } from "react";
import { Link } from "./router";
import {
  ArrowRight,
  Box,
  ChevronRight,
  Headphones,
  Leaf,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Warehouse,
  Watch,
  LampDesk,
  PenLine,
} from "lucide-react";
import { Button } from "./button";
import { warehouseImage } from "./assets";
import { useLiveCatalog } from "./live";
import { PublicShell } from "./public-shell";
import { CheckLine, PageLink, ProductCard, SectionTitle } from "./primitives";
const icons = [LampDesk, Headphones, ShoppingBag, Leaf, PenLine, Watch];
export function Home() {
  const [category, setCategory] = useState("All products");
  const { products, categories } = useLiveCatalog();
  return (
    <PublicShell>
      <main>
        <div className="first-screen">
        <section className="home-hero">
          <img
            src={warehouseImage}
            alt="RA Reseller warehouse team preparing customer orders"
            className="hero-photo"
          />
          <div className="hero-shade" />
          <div className="container hero-content">
            <span className="hero-eyebrow">
              <span /> YOUR UK WHOLESALE & FULFILMENT PARTNER
            </span>
            <h1>
              RA Reseller
              <span>
                Source smarter.
                <br />
                Sell more.
              </span>
            </h1>
            <p>
              Quality products for your business. Stored, packed
              <br className="desktop-break" /> and delivered to your customers by us.
            </p>
            <div className="hero-actions">
              <PageLink to="/register" variant="lime">
                Become a reseller <ArrowRight size={17} />
              </PageLink>
              <PageLink to="/products" variant="hero">
                Explore products <ArrowRight size={17} />
              </PageLink>
            </div>
            <div className="hero-checks">
              <CheckLine>UK warehouse</CheckLine>
              <CheckLine>Wholesale sourcing</CheckLine>
              <CheckLine>Direct delivery</CheckLine>
            </div>
          </div>
          <div className="hero-caption">
            <span className="hero-live" /> FROM OUR WAREHOUSE TO THEIR DOOR
          </div>
        </section>
        <section className="trust-band">
          <div className="container trust-grid">
            <div>
              <Box />
              <span>
                <strong>Products worth selling</strong>
                <small>Curated for your business</small>
              </span>
            </div>
            <div>
              <Warehouse />
              <span>
                <strong>Your stock, in safe hands</strong>
                <small>UK-based warehouse storage</small>
              </span>
            </div>
            <div>
              <PackageCheck />
              <span>
                <strong>We pack. You grow.</strong>
                <small>Careful, reliable fulfilment</small>
              </span>
            </div>
            <div>
              <Truck />
              <span>
                <strong>Straight to your customer</strong>
                <small>Your orders, our delivery network</small>
              </span>
            </div>
          </div>
        </section>
        </div>
        <section className="container category-section">
          <SectionTitle
            eyebrow="FIND YOUR NEXT BESTSELLER"
            title="Good products. Great possibilities."
            action={
              <PageLink to="/products" variant="ghost">
                All categories <ArrowRight />
              </PageLink>
            }
          />
          <div className="category-grid">
            {categories.filter((c) => c !== "All products").map((c, i) => {
              const Icon = icons[i] ?? Box;
              return (
                <Link
                  to="/products"
                  search={{ category: c }}
                  className={`category-tile category-${i}`}
                  key={c}
                >
                  <Icon size={27} />
                  <span>{c}</span>
                  <ChevronRight size={16} />
                </Link>
              );
            })}
          </div>
        </section>
        <section className="product-section">
          <div className="container">
            <SectionTitle
              eyebrow="CURATED FOR YOUR CUSTOMERS"
              title="Discover what’s in demand"
              description="Fresh finds and customer favourites, ready for your next opportunity."
              action={
                <PageLink to="/products" variant="ghost">
                  View all products <ArrowRight />
                </PageLink>
              }
            />
            <div className="category-tabs">
              {categories.map((c) => (
                <Button
                  variant="ghost"
                  key={c}
                  className={category === c ? "tab-selected" : ""}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </Button>
              ))}
            </div>
            <div className="product-grid">
              {products
                .filter((p) => category === "All products" || p.category === category)
                .slice(0, 8)
                .map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
            </div>
            <div className="catalogue-note">
              <ShieldCheck size={15} />
              <span>
                Wholesale prices and stock quantities are available to approved resellers.
              </span>
              <Link to="/register">
                Join RA Reseller <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </section>
        <section className="container how-section">
          <SectionTitle
            eyebrow="A SIMPLER WAY TO SELL"
            title="Your business. Our fulfilment."
            description="From sourcing to their doorstep — we take care of the in-between."
            action={
              <PageLink to="/how-it-works" variant="ghost">
                See how it works <ArrowRight />
              </PageLink>
            }
          />
          <div className="steps-grid">
            {[
              {
                icon: ShoppingBag,
                title: "Find your products",
                text: "Browse our curated catalogue and choose the products your customers will love.",
              },
              {
                icon: Box,
                title: "Secure your stock",
                text: "Purchase or request a reservation. Your stock stays safely in our UK warehouse.",
              },
              {
                icon: Truck,
                title: "We deliver for you",
                text: "Send us your customer order. We pick, pack and deliver straight to their door.",
              },
            ].map((s, i) => (
              <div className="how-step" key={s.title}>
                <div className="step-top">
                  <span className="step-icon">
                    <s.icon />
                  </span>
                  <span>0{i + 1}</span>
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="fulfilment-band">
          <div className="container fulfilment-inner">
            <div>
              <span className="eyebrow">MORE THAN A SUPPLIER</span>
              <h2>
                A warehouse behind
                <br />
                your ambition.
              </h2>
              <p>
                Focus on your storefront and your customers. We’ll look after the products, the
                packing and the journey to their door.
              </p>
              <div className="benefit-lines">
                <CheckLine>Carefully managed UK stock</CheckLine>
                <CheckLine>Direct-to-customer fulfilment</CheckLine>
                <CheckLine>A partner for every stage of growth</CheckLine>
              </div>
              <PageLink to="/services" variant="outline">
                Our fulfilment services <ArrowRight />
              </PageLink>
            </div>
            <img src={warehouseImage} alt="Modern UK fulfilment warehouse" loading="lazy" />
          </div>
        </section>
        <section className="container faq-home">
          <SectionTitle
            eyebrow="A LITTLE MORE CLARITY"
            title="Good questions. Straight answers."
            action={
              <PageLink to="/faq" variant="ghost">
                All FAQs <ArrowRight />
              </PageLink>
            }
          />
          {[
            "How does RA Reseller work?",
            "Can you deliver directly to my customers?",
            "How can I access wholesale prices?",
          ].map((q, i) => (
            <details key={q}>
              <summary>
                {q}
                <span>+</span>
              </summary>
              <p>
                {
                  [
                    "You source products from our catalogue, secure your stock, and submit fulfilment requests. Our UK warehouse handles picking, packing and dispatch.",
                    "Yes. Resellers can request delivery to their customer or their own business address. Available services are shown when arranging fulfilment.",
                    "Register your business to request reseller access. Wholesale pricing is available within the approved reseller portal.",
                  ][i]
                }
              </p>
            </details>
          ))}
        </section>
      </main>
    </PublicShell>
  );
}
