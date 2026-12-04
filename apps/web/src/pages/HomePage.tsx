import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, type ShopCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

export function HomePage() {
  const products = useQuery({
    queryKey: ['home-catalog'],
    queryFn: () => apiFetch<{ data: ShopCard[] }>('/catalog/products?limit=12&sort=newest'),
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const featured = products.data?.data ?? [];
  const coverByCategory = new Map<string, string>();
  for (const product of featured) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }

  return (
    <div>
      <section className="relative isolate min-h-[620px] overflow-hidden bg-ink text-white">
        <img
          src="/catalog/table-lamp.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[72%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
        <div className="relative mx-auto flex min-h-[620px] max-w-7xl items-center px-4 py-16">
          <div className="max-w-xl">
            <p className="text-sm font-semibold tracking-[0.16em] text-white/75 uppercase">UK wholesale warehouse</p>
            <h1 className="mt-4 text-5xl leading-[1.02] font-extrabold tracking-tight sm:text-6xl">
              Stock you can sell without storing it.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">
              You sell on your own shop. Your customer pays you. We keep the stock, pack the order, and send it on.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn btn-light px-5 py-3 text-base">
                Shop the catalog
              </Link>
              <Link to="/register" className="btn btn-line px-5 py-3 text-base">
                Apply as a reseller
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-pine">In the warehouse</p>
            <h2 className="mt-1 text-3xl">Ready to sell</h2>
          </div>
          <Link to="/catalog" className="text-sm font-semibold text-pine">
            See all
          </Link>
        </div>
        {products.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading products…</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-4">
        <h2 className="text-3xl">Shop by category</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="min-w-0 overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04),0_8px_20px_rgba(17,17,17,0.05)]">
              {coverByCategory.get(category.slug) ? (
                <img src={coverByCategory.get(category.slug)} alt="" className="aspect-square w-full object-cover" />
              ) : (
                <div className="aspect-square bg-white" />
              )}
              <span className="block truncate px-3 py-3 text-sm font-semibold">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-12 md:grid-cols-3">
        <article className="rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          <h2 className="text-xl">Reserve for 72 hours</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">Hold the units while you take the sale. Unused quantity comes back. There is no deposit.</p>
        </article>
        <article className="rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          <h2 className="text-xl">Your customer pays you</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">They never create an account here. You pay RA Reseller the wholesale price online before the stock is allocated.</p>
        </article>
        <article className="rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          <h2 className="text-xl">We pack in your brand</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">Parcels to your customer can show your name. Packing itself is not a charge.</p>
        </article>
      </section>
    </div>
  );
}
