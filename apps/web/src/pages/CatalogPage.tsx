import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ProductCard, ProductSkeleton, type ShopCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';
import { defaultCatalogKey } from '../lib/catalog';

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

  const queryClient = useQueryClient();
  const cached = queryClient.getQueryData<{ data: ShopCard[]; total: number }>(defaultCatalogKey);
  const plainBrowse = !q && !brand && !inStock && !min && !max;
  const seeded =
    plainBrowse && cached
      ? {
          data: categorySlug ? cached.data.filter((item) => item.categorySlug === categorySlug) : cached.data,
          total: categorySlug
            ? cached.data.filter((item) => item.categorySlug === categorySlug).length
            : cached.total,
        }
      : undefined;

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
    placeholderData: seeded,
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
    <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="h-fit rounded-2xl bg-white p-4 lg:sticky lg:top-28">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink/40 uppercase">Categories</p>
        <nav className="mt-3 grid gap-1 text-sm">
          <Link to="/catalog" className={`rounded-lg px-3 py-2 ${categorySlug ? 'hover:bg-mist' : 'bg-[#e8f0fe] font-semibold text-pine'}`}>
            All products
          </Link>
          {(categories.data?.data ?? []).map((category) => (
            <Link
              key={category.id}
              to={`/catalog/${category.slug}`}
              className={`rounded-lg px-3 py-2 ${category.slug === categorySlug ? 'bg-[#e8f0fe] font-semibold text-pine' : 'hover:bg-mist'}`}
            >
              {category.name}
            </Link>
          ))}
        </nav>
        <form
          className="mt-5 grid gap-3 border-t border-line pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            update({ q: draft, min: minPounds, max: maxPounds });
          }}
        >
          <label className="text-xs font-semibold text-ink/55">
            Search
            <input className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" value={draft} placeholder="Name or brand" onChange={(event) => setDraft(event.target.value)} />
          </label>
          <label className="text-xs font-semibold text-ink/55">
            Brand
            <select className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" value={brand} onChange={(event) => update({ brand: event.target.value })}>
              <option value="">All brands</option>
              {(brands.data?.data ?? []).map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-ink/55">
            Stock
            <select className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" value={inStock} onChange={(event) => update({ inStock: event.target.value })}>
              <option value="">Any stock</option>
              <option value="true">In stock</option>
              <option value="false">Out of stock</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-ink/55">
              Min £
              <input className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" inputMode="decimal" value={minPounds} onChange={(event) => setMinPounds(event.target.value)} />
            </label>
            <label className="text-xs font-semibold text-ink/55">
              Max £
              <input className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" inputMode="decimal" value={maxPounds} onChange={(event) => setMaxPounds(event.target.value)} />
            </label>
          </div>
          <button className="btn px-4 py-2 text-sm" type="submit">
            Apply filters
          </button>
        </form>
      </aside>
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-pine uppercase">Catalog</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-4xl">{title}</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/60">
              {products.isSuccess ? `${total} ${total === 1 ? 'product' : 'products'}. ` : ''}
              Guests see a suggested retail price. An approved vendor sees the wholesale price and can reserve or buy.
            </p>
          </div>
          <label className="text-xs font-semibold text-ink/55">
            Sort
            <select className="mt-1 block rounded-lg border border-line bg-white px-3 py-2 text-sm" value={sort} onChange={(event) => update({ sort: event.target.value })}>
              <option value="newest">Newest</option>
              <option value="name">Name</option>
              <option value="price_asc">Price, low to high</option>
              <option value="price_desc">Price, high to low</option>
            </select>
          </label>
        </div>
        {products.isError ? <p className="mt-8 text-clay">The catalog could not be loaded.</p> : null}
        {products.data && products.data.data.length === 0 ? <p className="mt-8 text-ink/70">No products match these filters.</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {products.isLoading && !products.data
            ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
            : (products.data?.data ?? []).map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </div>
    </section>
  );
}
