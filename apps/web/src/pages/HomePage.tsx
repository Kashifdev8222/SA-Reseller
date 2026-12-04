import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, type ShopCard } from '../components/ProductCard';
import { ProductPhoto } from '../components/ProductPhoto';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

export function HomePage() {
  const products = useQuery({
    queryKey: ['home-catalog'],
    queryFn: () => apiFetch<{ data: ShopCard[] }>('/catalog/products?limit=8&sort=newest'),
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const featured = products.data?.data ?? [];

  return (
    <div>
      <section className="bg-[#111318] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 lg:grid-cols-[1fr_1.1fr] lg:py-14">
          <div>
            <p className="text-sm font-medium text-white/60">Dropship from a UK warehouse</p>
            <h1 className="mt-3 max-w-lg text-4xl leading-[1.05] md:text-6xl">Sell the stock. We store it, pack it, and send it.</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-white/70">
              Browse wholesale products, reserve them for 72 hours, and pay the full wholesale price online before the units are yours.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn">
                Shop the catalog
              </Link>
              <Link to="/register" className="btn border border-white/20 bg-transparent">
                Apply as a reseller
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {featured.slice(0, 4).map((product) => (
              <Link key={product.id} to={`/catalog/product/${product.slug}`} className="overflow-hidden bg-white">
                <ProductPhoto name={product.name} imagePath={product.imagePath} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-5 text-sm md:grid-cols-4">
          <p><span className="block font-semibold">72 hours</span><span className="text-ink/55">Reservation hold</span></p>
          <p><span className="block font-semibold">Pounds</span><span className="text-ink/55">Wholesale in GBP</span></p>
          <p><span className="block font-semibold">Your brand</span><span className="text-ink/55">On customer parcels</span></p>
          <p><span className="block font-semibold">UK warehouse</span><span className="text-ink/55">We pack and deliver</span></p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-ink/50">Catalog</p>
            <h2 className="text-2xl">Products ready to sell</h2>
          </div>
          <Link to="/catalog" className="text-sm font-semibold text-pine">See all</Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading products…</p> : null}
      </section>

      <section className="bg-mist">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <h2 className="text-2xl">Shop by category</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} to={`/catalog/${category.slug}`} className="flex items-center justify-between bg-white px-4 py-5">
                <span className="text-lg font-semibold">{category.name}</span>
                <span className="text-sm text-pine">View</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
