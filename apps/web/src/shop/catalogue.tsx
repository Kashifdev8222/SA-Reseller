import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal, Grid2X2, List, ArrowRight } from "lucide-react";
import { Button } from "./button";
import { money } from "./platform";
import { useLiveCatalog } from "./live";
import { ProductCard, Empty, ProductImage, PageLink, Crumb } from "./primitives";
import { PublicShell, SearchField } from "./public-shell";
export function Catalogue({
  approved = false,
  initialCategory = "All products",
}: {
  approved?: boolean;
  initialCategory?: string;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState("featured");
  const [filters, setFilters] = useState(false);
  const [list, setList] = useState(false);
  const live = useLiveCatalog();
  const products = live.products;
  const categories = live.categories;
  const filtered = products
    .filter(
      (p) =>
        (category === "All products" || p.category === category) &&
        `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "price-low"
        ? a.retail - b.retail
        : sort === "price-high"
          ? b.retail - a.retail
          : sort === "name"
            ? a.name.localeCompare(b.name)
            : 0,
    );
  return (
    <div className="catalog-layout">
      <aside className={`filter-sidebar ${filters ? "filters-open" : ""}`}>
        <h4>Categories</h4>
        {categories.map((c) => (
          <label className="filter-item" key={c}>
            <input type="radio" checked={category === c} onChange={() => setCategory(c)} />
            {c}
          </label>
        ))}
        <h4>Availability</h4>
        <label className="filter-item">
          <input type="checkbox" defaultChecked />
          In stock
        </label>
        <div className="info-callout">
          <h3>{approved ? "Your next opportunity" : "Built for resellers"}</h3>
          <p>
            {approved
              ? "Browse the latest stock and source your next bestseller."
              : "Register your business to access wholesale prices and fulfilment services."}
          </p>
          {!approved && (
            <PageLink to="/register" className="w-full">
              Join RA Reseller
            </PageLink>
          )}
        </div>
      </aside>
      <div>
        <div className="catalog-tools">
          <SearchField value={query} onChange={setQuery} />
          <Button variant="outline" className="mobile-filter" onClick={() => setFilters(!filters)}>
            <SlidersHorizontal />
            Filters
          </Button>
          <select
            className="field-select"
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="featured">Featured products</option>
            <option value="name">Name A–Z</option>
            <option value="price-low">RRP: low to high</option>
            <option value="price-high">RRP: high to low</option>
          </select>
          {approved && (
            <Button
              variant="outline"
              size="icon"
              aria-label="Toggle product view"
              onClick={() => setList(!list)}
            >
              {list ? <Grid2X2 /> : <List />}
            </Button>
          )}
        </div>
        <div className="result-count">
          {filtered.length} products · {category}
        </div>
        {filtered.length === 0 ? (
          <Empty
            title="No matching products"
            description="Try a different product name or category."
          />
        ) : list ? (
          <div className="panel table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Wholesale</th>
                  <th>RRP</th>
                  <th>Available</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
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
                      <PageLink to={approved ? `/reseller/product/${p.id}` : `/products/${p.id}`} variant="ghost">
                        View <ArrowRight />
                      </PageLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="product-grid">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} approved={approved} portal={approved} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
export function PublicCatalogue() {
  const [params] = useSearchParams();
  const category = params.get("category") || "All products";
  return (
    <PublicShell>
      <main className="container">
        <Crumb label="Product catalogue" />
        <div className="page-intro">
          <div className="eyebrow text-primary">YOUR NEXT BESTSELLER IS HERE</div>
          <h1>Products with potential.</h1>
          <p>
            Discover a carefully curated range for your business. Quality products, a UK warehouse
            and fulfilment that works around you.
          </p>
        </div>
        <Catalogue key={category} initialCategory={category} />
      </main>
    </PublicShell>
  );
}
