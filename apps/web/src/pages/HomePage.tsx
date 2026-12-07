import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton } from '../components/ProductCard';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
import { categoryCover } from '../lib/categoryCovers';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

const steps = [
  {
    number: '1',
    title: 'Choose the product',
    body: 'The catalog is ours. The stock is already in the UK warehouse. You pick what to sell on your own shop.',
  },
  {
    number: '2',
    title: 'Reserve or pay',
    body: 'Hold the units for 72 hours with no deposit, or pay the full wholesale price online before the stock is allocated.',
  },
  {
    number: '3',
    title: 'We pack and send',
    body: 'Tell us the customer’s name and address. We pack the parcel and deliver it. Packing is not a separate charge.',
  },
];

const points = [
  ['Your customer pays you', 'They buy on your shop. They do not pay RA Reseller and they do not need an account here.'],
  ['You pay wholesale first', 'The full wholesale price is paid online before the stock is yours to send.'],
  ['Delivery is separate', 'We set the delivery price. A missing price is not free and blocks the send.'],
  ['Packing is included', 'The warehouse packs the order. There is no packing fee.'],
];

export function HomePage() {
  const products = useQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const listed = products.data?.data ?? [];
  const featured = listed.slice(0, 8);
  const coverByCategory = new Map<string, string>();
  for (const product of listed) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }

  return (
    <div>
      <section className="mx-auto max-w-7xl px-4 pt-4">
        <div className="relative h-[280px] overflow-hidden rounded-3xl sm:h-[420px]">
          <img src="/catalog/studio-headphones.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[72%_center]" />
          <div className="absolute top-6 left-4 w-[min(100%-2rem,22rem)] rounded-2xl bg-white p-5 shadow-[0_12px_40px_rgba(17,17,17,0.16)] sm:top-10 sm:left-10 sm:p-7">
            <h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">Buy the stock. We store it and send it.</h1>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              RA Reseller lists the products and keeps them in the United Kingdom. You sell them on your own shop. We pack the order and deliver it.
            </p>
            <Link to="/catalog" className="btn mt-5 w-full">
              Browse the catalog
            </Link>
            <Link to="/how-it-works" className="mt-3 block text-center text-sm font-semibold text-pine">
              How it works
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold">Categories</h2>
          <Link to="/catalog" className="text-sm font-semibold text-pine">
            All products
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="group">
              <img
                src={categoryCover(category.slug, coverByCategory.get(category.slug))}
                alt=""
                className="aspect-square w-full rounded-2xl object-cover"
              />
              <span className="mt-2 block text-center text-sm font-semibold">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">In the warehouse</h2>
            <p className="mt-1 text-sm text-ink/55">Suggested retail for guests. Approved vendors see the wholesale price.</p>
          </div>
          <Link to="/catalog" className="shrink-0 text-sm font-semibold text-pine">
            See more
          </Link>
        </div>
        {products.isError ? <p className="mt-6 text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.isLoading
            ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
            : featured.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="bg-white py-12">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-semibold">How an order works</h2>
            <Link to="/how-it-works" className="text-sm font-semibold text-pine">
              Read the full steps
            </Link>
          </div>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.number} className="rounded-2xl bg-[#eef2f2] p-5">
                <span className="text-sm font-semibold text-pine">{step.number}</span>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/65">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl bg-ink px-7 py-8 text-white">
          <h2 className="text-3xl font-semibold text-white">Apply, then buy from the warehouse.</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/70">
            A new account stays pending until we approve it. After that you can reserve stock, pay the wholesale price, and ask us to send the parcel.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-light">
              Create an account
            </Link>
            <Link to="/about" className="btn btn-line">
              About the warehouse
            </Link>
          </div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {points.map(([title, body]) => (
            <li key={title} className="rounded-2xl bg-white px-5 py-4">
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink/60">{body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
