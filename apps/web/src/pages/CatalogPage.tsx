import { formatPence } from '@sa/contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductMark } from '../components/ProductMark';
import { apiFetch } from '../lib/api';

type CatalogCard = {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryName: string | null;
  categorySlug: string | null;
  brandName: string | null;
  brandSlug: string | null;
  suggestedRetailMinor: number | null;
  inStock: boolean;
  wholesaleFromMinor?: number;
  availableQuantity?: number;
};

type Named = { id: string; name: string; slug: string };

export function CatalogPage() {
  const { categorySlug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get('q') ?? '');
  const q = params.get('q') ?? '';
  const brand = params.get('brand') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const inStock = params.get('inStock') ?? '';

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/categories'),
  });
  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/brands'),
  });
  const products = useQuery({
    queryKey: ['catalog', categorySlug, q, brand, sort, inStock],
    queryFn: () => {
      const search = new URLSearchParams();
      if (categorySlug) search.set('category', categorySlug);
      if (q) search.set('q', q);
      if (brand) search.set('brand', brand);
      if (sort) search.set('sort', sort);
      if (inStock) search.set('inStock', inStock);
      search.set('limit', '24');
      return apiFetch<{ data: CatalogCard[]; total: number }>(`/catalog/products?${search.toString()}`);
    },
  });

  function update(next: Record<string, string>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value);
      else merged.delete(key);
    }
    setParams(merged);
  }

  const title = categories.data?.data.find((category) => category.slug === categorySlug)?.name ?? 'Catalog';

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Wholesale catalog</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl text-pine-deep">{title}</h1>
        <p className="max-w-sm text-sm leading-relaxed text-ink/70">
          Guests see a suggested retail price and whether an item is in stock. Wholesale prices are shown to active resellers.
        </p>
      </div>

      <div className="mt-8 flex gap-2 overflow-x-auto pb-2">
        <Link to="/catalog" className={categorySlug ? 'btn btn-ghost px-4 py-2 text-sm' : 'btn px-4 py-2 text-sm'}>
          All
        </Link>
        {(categories.data?.data ?? []).map((category) => (
          <Link
            key={category.id}
            to={`/catalog/${category.slug}`}
            className={category.slug === categorySlug ? 'btn px-4 py-2 text-sm' : 'btn btn-ghost px-4 py-2 text-sm'}
          >
            {category.name}
          </Link>
        ))}
      </div>

      <form
        className="mt-4 grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          update({ q: draft });
        }}
      >
        <input className="field" value={draft} placeholder="Search name or brand" onChange={(event) => setDraft(event.target.value)} />
        <select className="field" value={brand} onChange={(event) => update({ brand: event.target.value })}>
          <option value="">All brands</option>
          {(brands.data?.data ?? []).map((item) => (
            <option key={item.id} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
        <select className="field" value={sort} onChange={(event) => update({ sort: event.target.value })}>
          <option value="newest">Newest</option>
          <option value="name">Name</option>
          <option value="price_asc">Price, low to high</option>
          <option value="price_desc">Price, high to low</option>
        </select>
        <button className="btn" type="submit">
          Search
        </button>
      </form>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={inStock === 'true'}
          onChange={(event) => update({ inStock: event.target.checked ? 'true' : '' })}
        />
        In stock only
      </label>

      {products.isLoading ? <p className="mt-10 text-ink/70">Loading the catalog…</p> : null}
      {products.isError ? <p className="mt-10 text-clay">The catalog could not be loaded.</p> : null}
      {products.data && products.data.data.length === 0 ? (
        <p className="mt-10 text-ink/70">No products match this search.</p>
      ) : null}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(products.data?.data ?? []).map((product) => (
          <Link key={product.id} to={`/catalog/product/${product.slug}`} className="rounded-3xl border border-line bg-white/70 p-3 transition hover:-translate-y-0.5">
            <ProductMark name={product.name} />
            <div className="px-2 pb-3 pt-4">
              <p className="text-xs tracking-[0.14em] text-ink/50 uppercase">{product.brandName ?? 'SA Reseller'}</p>
              <h2 className="mt-1 text-3xl text-pine-deep">{product.name}</h2>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/70">{product.description}</p>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  {product.wholesaleFromMinor !== undefined ? (
                    <>
                      <p className="text-xs text-ink/50">Wholesale</p>
                      <p className="text-lg">{product.wholesaleFromMinor === null ? '—' : formatPence(product.wholesaleFromMinor)}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-ink/50">Suggested retail</p>
                      <p className="text-lg">
                        {product.suggestedRetailMinor === null ? 'Sign in for trade price' : formatPence(product.suggestedRetailMinor)}
                      </p>
                    </>
                  )}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${product.inStock ? 'bg-pine text-paper' : 'bg-mist text-ink/70'}`}>
                  {product.inStock ? 'In stock' : 'Out of stock'}
                </span>
              </div>
              {product.availableQuantity !== undefined ? (
                <p className="mt-2 text-xs text-ink/60">{product.availableQuantity} available to reserve or buy</p>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
