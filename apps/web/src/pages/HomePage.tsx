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
  const hero =
    featured.find((product) => product.slug === 'table-lamp') ??
    featured.find((product) => product.slug === 'wool-throw') ??
    featured.find((product) => product.imagePath) ??
    featured[0];
  const coverByCategory = new Map<string, string>();
  for (const product of featured) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }

  return (
    <div>
      <section className="relative min-h-[560px] overflow-hidden bg-pine-deep">
        {hero?.imagePath ? (
          <img src={hero.imagePath} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-black/10" />
        <div className="relative mx-auto flex min-h-[560px] max-w-7xl items-center px-4 py-16">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl sm:p-8">
            <p className="text-sm font-semibold text-pine">UK wholesale</p>
            <h1 className="mt-2 text-4xl leading-[1.05] text-ink">Stock you can sell without storing it.</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              Choose from the warehouse, reserve it for 72 hours, and sell it on your own shop. We pack it and send it on.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link to="/catalog" className="btn">
                Shop the catalog
              </Link>
              <Link to="/how-it-works" className="text-sm font-semibold text-pine">
                How it works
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
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-4">
        <h2 className="text-3xl">Shop by category</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="group relative h-36 overflow-hidden rounded-2xl bg-pine-deep">
              {coverByCategory.get(category.slug) ? (
                <img src={coverByCategory.get(category.slug)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
              ) : null}
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-black/10" />
              <span className="absolute bottom-3 left-4 text-lg font-bold text-white">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-12 md:grid-cols-3">
        <article className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <p className="text-sm font-semibold text-pine">01</p>
          <h2 className="mt-2 text-xl">Reserve for 72 hours</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">Hold the units while you take the sale. Unused quantity comes back. There is no deposit.</p>
        </article>
        <article className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <p className="text-sm font-semibold text-pine">02</p>
          <h2 className="mt-2 text-xl">Your customer pays you</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">They never create an account here. You pay SA Reseller the wholesale price online.</p>
        </article>
        <article className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <p className="text-sm font-semibold text-pine">03</p>
          <h2 className="mt-2 text-xl">We pack in your brand</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">Parcels to your customer can show your name. Packing itself is not a charge.</p>
        </article>
      </section>
    </div>
  );
}
