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
    <section className="mx-auto max-w-7xl px-4 py-8">
      <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Catalog</p>
      <h1 className="mt-2 text-4xl sm:text-5xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/60">
        {products.isSuccess ? `${total} ${total === 1 ? 'product' : 'products'}. ` : ''}
        Guests see a suggested retail price. An approved vendor sees the wholesale price and can reserve or buy.
      </p>

      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link to="/catalog" className={`rounded-full px-3 py-1.5 ${categorySlug ? 'bg-white ring-1 ring-line' : 'bg-ink text-white'}`}>
          All
        </Link>
        {(categories.data?.data ?? []).map((category) => (
          <Link
            key={category.id}
            to={`/catalog/${category.slug}`}
            className={`rounded-full px-3 py-1.5 ${category.slug === categorySlug ? 'bg-ink text-white' : 'bg-white ring-1 ring-line'}`}
          >
            {category.name}
          </Link>
        ))}
      </div>

      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          update({ q: draft, min: minPounds, max: maxPounds });
        }}
      >
        <label className="text-sm">
          Brand
          <select className="mt-1 block rounded-xl border border-line bg-white px-3 py-2" value={brand} onChange={(event) => update({ brand: event.target.value })}>
            <option value="">All brands</option>
            {(brands.data?.data ?? []).map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Sort
          <select className="mt-1 block rounded-xl border border-line bg-white px-3 py-2" value={sort} onChange={(event) => update({ sort: event.target.value })}>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="price_asc">Price, low to high</option>
            <option value="price_desc">Price, high to low</option>
          </select>
        </label>
        <label className="text-sm">
          Stock
          <select
            className="mt-1 block rounded-xl border border-line bg-white px-3 py-2"
            value={inStock}
            onChange={(event) => update({ inStock: event.target.value })}
          >
            <option value="">Any stock</option>
            <option value="true">In stock</option>
            <option value="false">Out of stock</option>
          </select>
        </label>
        <label className="text-sm">
          Search
          <input className="mt-1 block w-40 rounded-xl border border-line bg-white px-3 py-2" value={draft} placeholder="Name or brand" onChange={(event) => setDraft(event.target.value)} />
        </label>
        <label className="text-sm">
          Min £
          <input className="mt-1 block w-24 rounded-xl border border-line bg-white px-3 py-2" inputMode="decimal" value={minPounds} onChange={(event) => setMinPounds(event.target.value)} />
        </label>
        <label className="text-sm">
          Max £
          <input className="mt-1 block w-24 rounded-xl border border-line bg-white px-3 py-2" inputMode="decimal" value={maxPounds} onChange={(event) => setMaxPounds(event.target.value)} />
        </label>
        <button className="btn" type="submit">
          Apply
        </button>
      </form>

      {products.isError ? <p className="mt-8 text-clay">The catalog could not be loaded.</p> : null}
      {products.data && products.data.data.length === 0 ? <p className="mt-8 text-ink/70">No products match these filters.</p> : null}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {products.isLoading && !products.data
          ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
          : (products.data?.data ?? []).map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  );
}
