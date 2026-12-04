import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton } from '../components/ProductCard';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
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
    <div className="bg-[#f6f3ee]">
      <section className="relative isolate overflow-hidden bg-[#1c1916] text-white">
        <img src="/catalog/wool-throw.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1c1916] via-[#1c1916]/92 to-[#1c1916]/40" />
        <div className="relative mx-auto grid min-h-[580px] max-w-7xl items-center gap-10 px-4 py-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-white/70 uppercase">UK wholesale warehouse</p>
            <h1 className="mt-4 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
              Buy the stock. We store it and send it.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/80">
              RA Reseller lists the products and keeps them in the United Kingdom. You sell them on your own shop. Your customer pays you. We pack the order and deliver it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn btn-light px-5 py-3">
                Browse the catalog
              </Link>
              <Link to="/register" className="btn btn-line px-5 py-3">
                Apply to buy wholesale
              </Link>
            </div>
          </div>
          <img
            src="/catalog/table-lamp.jpg"
            alt="Table lamp stored in the RA Reseller warehouse"
            className="mx-auto h-[460px] w-auto max-w-full rounded-[1.75rem] object-contain shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
          />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-2">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['One catalog', 'We list every product. You do not upload your own stock.'],
            ['Approved vendors', 'Apply first. Reserve and pay open after we approve you.'],
            ['72-hour hold', 'Reserve units with no deposit while you take the sale.'],
            ['UK fulfilment', 'We pack and deliver. Delivery is priced on its own.'],
          ].map(([title, body]) => (
            <article key={title} className="rounded-2xl bg-white px-5 py-5">
              <h2 className="text-base">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/60">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-pine uppercase">Shop by category</p>
            <h2 className="mt-2 text-3xl">What you can sell</h2>
          </div>
          <Link to="/catalog" className="text-sm font-semibold text-pine">
            All products
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {(categories.data?.data ?? []).map((category) => {
            const cover = coverByCategory.get(category.slug);
            return (
              <Link key={category.id} to={`/catalog/${category.slug}`}>
                <span className="block aspect-square overflow-hidden rounded-2xl bg-white">
                  {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="mt-2 block text-sm font-semibold">{category.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bg-white py-12">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-pine uppercase">In the warehouse</p>
              <h2 className="mt-2 text-3xl">Ready to offer</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/55">
                The price here is a suggested retail price. An approved vendor sees the wholesale price after signing in.
              </p>
            </div>
            <Link to="/catalog" className="text-sm font-semibold text-pine">
              Open the catalog
            </Link>
          </div>
          {products.isError ? <p className="mt-6 text-sm text-clay">The catalog could not be loaded.</p> : null}
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {products.isLoading
              ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
              : featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-pine uppercase">How an order works</p>
          <h2 className="mt-2 text-3xl sm:text-4xl">From your sale to our door</h2>
          <p className="mt-3 leading-relaxed text-ink/65">
            Your customer never signs up here. They buy from you. You use this site to take the stock and ask us to deliver.
          </p>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.number} className="rounded-3xl bg-white p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e8f0fe] text-sm font-bold text-pine">{step.number}</span>
              <h3 className="mt-4 text-xl">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{step.body}</p>
            </li>
          ))}
        </ol>
        <Link to="/how-it-works" className="mt-6 inline-block text-sm font-semibold text-pine">
          Read the full steps
        </Link>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 pb-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[28px] bg-[#161616] px-8 py-10 text-white">
          <p className="text-xs font-semibold tracking-[0.16em] text-white/50 uppercase">Reseller account</p>
          <h2 className="mt-3 max-w-md text-4xl text-white">Apply, then buy from the warehouse.</h2>
          <p className="mt-4 max-w-md leading-relaxed text-white/70">
            A new account stays pending until we approve it. After that you can reserve stock, pay the wholesale price, and ask us to send the parcel in your brand.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-light">
              Create an account
            </Link>
            <Link to="/sign-in" className="btn btn-line">
              Sign in
            </Link>
          </div>
        </div>
        <ul className="grid gap-3">
          {[
            ['Your customer pays you', 'They buy on your shop. They do not pay RA Reseller and they do not need an account here.'],
            ['You pay wholesale first', 'The full wholesale price is paid online before the stock is yours to send.'],
            ['Delivery is separate', 'We set the delivery price. A missing price is not free and blocks the send.'],
            ['Packing is included work', 'The warehouse packs the order. There is no packing fee.'],
          ].map(([title, body]) => (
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
