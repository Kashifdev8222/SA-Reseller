import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductCard, type ShopCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';

type Named = { id: string; name: string; slug: string };

export function CatalogPage() {
  const { categorySlug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get('q') ?? '');
  const [minPounds, setMinPounds] = useState(params.get('min') ?? '');
  const [maxPounds, setMaxPounds] = useState(params.get('max') ?? '');
  const q = params.get('q') ?? '';
  const brand = params.get('brand') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const inStock = params.get('inStock') ?? '';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/categories'),
  });
  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/brands'),
  });
  const products = useQuery({
    queryKey: ['catalog', categorySlug, q, brand, sort, inStock, min, max],
    queryFn: () => {
      const search = new URLSearchParams();
      if (categorySlug) search.set('category', categorySlug);
      if (q) search.set('q', q);
      if (brand) search.set('brand', brand);
      if (sort) search.set('sort', sort);
      if (inStock) search.set('inStock', inStock);
      if (min) search.set('minPrice', String(Math.round(Number(min) * 100)));
      if (max) search.set('maxPrice', String(Math.round(Number(max) * 100)));
      search.set('limit', '24');
      return apiFetch<{ data: ShopCard[]; total: number }>(`/catalog/products?${search.toString()}`);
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

  const title = categories.data?.data.find((category) => category.slug === categorySlug)?.name ?? 'All products';
  const total = products.data?.total ?? products.data?.data.length ?? 0;

  return (
    <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[240px_1fr]">
      <aside className="h-fit space-y-5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div>
          <p className="text-xs font-semibold tracking-wide text-ink/45 uppercase">Category</p>
          <div className="mt-2 grid gap-1 text-sm">
            <Link to="/catalog" className={categorySlug ? 'text-ink/70' : 'font-semibold'}>
              All products
            </Link>
            {(categories.data?.data ?? []).map((category) => (
              <Link
                key={category.id}
                to={`/catalog/${category.slug}`}
                className={category.slug === categorySlug ? 'font-semibold' : 'text-ink/70'}
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
        <label className="block text-sm">
          Brand
          <select className="field mt-1" value={brand} onChange={(event) => update({ brand: event.target.value })}>
            <option value="">All brands</option>
            {(brands.data?.data ?? []).map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            update({ q: draft, min: minPounds, max: maxPounds });
          }}
        >
          <label className="block text-sm">
            Search
            <input className="field mt-1" value={draft} placeholder="Name or brand" onChange={(event) => setDraft(event.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">
              Min £
              <input className="field mt-1" inputMode="decimal" value={minPounds} onChange={(event) => setMinPounds(event.target.value)} />
            </label>
            <label className="text-sm">
              Max £
              <input className="field mt-1" inputMode="decimal" value={maxPounds} onChange={(event) => setMaxPounds(event.target.value)} />
            </label>
          </div>
          <button className="btn w-full" type="submit">
            Apply
          </button>
        </form>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={inStock === 'true'}
            onChange={(event) => update({ inStock: event.target.checked ? 'true' : '' })}
          />
          In stock only
        </label>
      </aside>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-4xl">{title}</h1>
            <p className="mt-1 text-sm text-ink/55">{products.isSuccess ? `${total} products` : 'Loading the catalog…'}</p>
          </div>
          <select className="rounded-full border border-line bg-white px-4 py-2 text-sm" value={sort} onChange={(event) => update({ sort: event.target.value })}>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="price_asc">Price, low to high</option>
            <option value="price_desc">Price, high to low</option>
          </select>
        </div>
        {products.isError ? <p className="mt-8 text-clay">The catalog could not be loaded.</p> : null}
        {products.data && products.data.data.length === 0 ? <p className="mt-8 text-ink/70">No products match these filters.</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          {(products.data?.data ?? []).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
