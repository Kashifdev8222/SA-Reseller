import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton } from '../components/ProductCard';
import { apiFetch } from '../lib/api';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';

type Named = { id: string; name: string; slug: string };

const PER_ROW = 5;

export function HomePage() {
  const products = useQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/categories'),
  });
  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/brands'),
  });
  const [rows, setRows] = useState(1);
  const listed = products.data?.data ?? [];
  const visible = listed.slice(0, rows * PER_ROW);
  const hasMore = visible.length < listed.length;

  return (
    <div>
      <section className="relative h-[340px] overflow-hidden bg-[#f6c400] sm:h-[480px]">
        <img src="/catalog/studio-headphones.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[70%_center]" />
        <div className="absolute top-1/2 left-4 w-[min(100%-2rem,20rem)] -translate-y-1/2 rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(17,17,17,0.12)] sm:left-16 sm:p-7">
          <h1 className="text-[1.65rem] leading-tight font-semibold tracking-tight sm:text-3xl">Buy the stock. We store it and send it.</h1>
          <Link to="/catalog" className="btn mt-5 w-full">
            Browse the catalog
          </Link>
          <Link to="/how-it-works" className="mt-3 block text-center text-sm font-medium text-pine">
            How it works
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {products.isError ? <p className="text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.isLoading
            ? Array.from({ length: PER_ROW }, (_, index) => <ProductSkeleton key={index} />)
            : visible.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
        {hasMore ? (
          <div className="mt-8 flex justify-center">
            <button type="button" className="btn px-6" onClick={() => setRows((count) => count + 2)}>
              See more
            </button>
          </div>
        ) : null}
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 pb-12 lg:grid-cols-2">
        <div className="rounded-2xl border border-line p-5">
          <h2 className="text-base font-semibold">Categories</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} to={`/catalog/${category.slug}`} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-ink">
                {category.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line p-5">
          <h2 className="text-base font-semibold">Brands</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {(brands.data?.data ?? []).map((brand) => (
              <Link key={brand.id} to={`/catalog?brand=${brand.slug}`} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-ink">
                {brand.name}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
