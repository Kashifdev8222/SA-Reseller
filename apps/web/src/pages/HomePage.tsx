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
  const first = listed.slice(0, PER_ROW);
  const rest = listed.slice(PER_ROW, rows * PER_ROW);
  const hasMore = rows * PER_ROW < listed.length;

  return (
    <div>
      <section className="shop-hero relative h-[420px] w-full overflow-hidden sm:h-[585px]">
        <img src="/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[68%_center]" />
        <div className="relative mx-auto flex h-full max-w-7xl items-center px-4 sm:px-6">
          <div className="w-full max-w-[384px] rounded-[12px] bg-white p-8">
            <h1>Buy the stock. We store it and send it.</h1>
            <Link to="/catalog" className="shop-btn mt-6 w-full">
              Browse the catalog
            </Link>
            <Link to="/how-it-works" className="mt-3 block text-center text-base font-medium text-pine">
              How it works
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {products.isError ? <p className="text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {products.isLoading
            ? Array.from({ length: PER_ROW }, (_, index) => <ProductSkeleton key={index} />)
            : first.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 pb-4 sm:px-6 lg:grid-cols-2">
        <div className="shop-panel rounded-lg border border-line px-8 py-6">
          <h2>Categories</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} to={`/catalog/${category.slug}`} className="rounded-md border border-line px-3 py-1.5 text-sm text-[#15191a] hover:border-[#15191a]">
                {category.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="shop-panel rounded-lg border border-line px-8 py-6">
          <h2>Brands</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {(brands.data?.data ?? []).map((brand) => (
              <Link key={brand.id} to={`/catalog?brand=${brand.slug}`} className="rounded-md border border-line px-3 py-1.5 text-sm text-[#15191a] hover:border-[#15191a]">
                {brand.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {rest.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {rest.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {hasMore ? (
        <div className="flex justify-center py-8">
          <button type="button" className="shop-btn" onClick={() => setRows((count) => count + 2)}>
            See more
          </button>
        </div>
      ) : null}
    </div>
  );
}
