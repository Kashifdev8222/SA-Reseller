import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, type ShopCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

const steps = [
  {
    number: '01',
    title: 'Browse the products',
    body: 'RA Reseller lists the catalog. You choose what to sell on your own shop.',
  },
  {
    number: '02',
    title: 'Create an account',
    body: 'Anyone can apply. The owner approves the account before you can reserve or pay.',
  },
  {
    number: '03',
    title: 'Reserve or purchase',
    body: 'Hold stock for 72 hours with no deposit, or pay the wholesale price online and the stock is allocated.',
  },
  {
    number: '04',
    title: 'We deliver',
    body: 'You send the customer details. We pack and deliver. Delivery is charged. Packing is not a separate fee.',
  },
];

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
  const coverByCategory = new Map<string, string>();
  for (const product of featured) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }

  return (
    <div>
      <section className="relative isolate min-h-[640px] overflow-hidden bg-ink text-white">
        <img
          src="/catalog/table-lamp.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[72%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/20" />
        <div className="relative mx-auto flex min-h-[640px] max-w-7xl items-end px-4 pt-16 pb-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-[0.18em] text-white/70 uppercase">UK wholesale · dropshipping fulfillment</p>
            <h1 className="mt-4 max-w-xl text-5xl leading-[1.02] font-extrabold tracking-tight sm:text-6xl">
              Sell the stock. We store it and send it.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/80">
              List nothing of your own. Your customer pays you. RA Reseller keeps the goods, packs the order in your brand, and delivers it in the UK.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn btn-light px-5 py-3 text-base">
                Shop the catalog
              </Link>
              <Link to="/register" className="btn btn-line px-5 py-3 text-base">
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-16 max-w-7xl px-4">
        <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_rgba(17,17,17,0.12)] sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['The catalog', 'We list every product'],
            ['Your account', 'Apply, then we approve'],
            ['72 hours', 'Reserve with no deposit'],
            ['UK delivery', 'We pack and we send'],
          ].map(([title, body]) => (
            <div key={title} className="border-line px-5 py-5 sm:border-l sm:first:border-l-0">
              <p className="text-lg font-bold tracking-tight">{title}</p>
              <p className="mt-1 text-sm text-ink/60">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">How it works</p>
          <h2 className="mt-2 text-4xl">From your shop to our warehouse</h2>
          <p className="mt-3 text-ink/65">The same path the vendors on this platform use. Your customer never creates an account here.</p>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step) => (
            <li key={step.number} className="rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
              <p className="text-sm font-bold tracking-[0.16em] text-pine">{step.number}</p>
              <h3 className="mt-3 text-xl">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">In the warehouse</p>
            <h2 className="mt-2 text-4xl">Ready to sell</h2>
            <p className="mt-2 text-sm text-ink/55">Guests see a suggested retail price. An approved vendor sees the wholesale price.</p>
          </div>
          <Link to="/catalog" className="shrink-0 text-sm font-semibold text-pine">
            See all products
          </Link>
        </div>
        {products.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading products…</p> : null}
        {products.isError ? <p className="mt-6 text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <h2 className="text-4xl">Shop by category</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(categories.data?.data ?? []).map((category) => {
            const cover = coverByCategory.get(category.slug);
            return (
              <Link key={category.id} to={`/catalog/${category.slug}`} className="group relative block min-h-44 overflow-hidden rounded-2xl bg-ink">
                {cover ? (
                  <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                ) : null}
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />
                <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-semibold text-white">{category.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-8 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">For vendors</p>
          <h2 className="mt-2 text-4xl">Use us as your warehouse</h2>
          <p className="mt-4 leading-relaxed text-ink/70">
            You sell on your own website, marketplace, or social shop. When the order comes in, you reserve or buy the units here, then ask us to send the parcel. Direct-to-customer parcels show your brand, not the wholesale price.
          </p>
          <Link to="/register" className="btn mt-6">
            Apply as a vendor
          </Link>
        </div>
        <ul className="grid gap-3">
          {[
            ['You', 'Choose the product, take the sale, and keep what your customer pays you.'],
            ['RA Reseller', 'Holds the stock, packs the order, and delivers it in the UK.'],
            ['Delivery', 'The owner sets the delivery price. A missing price is not free.'],
            ['Packing', 'Done in the warehouse. There is no separate packing charge.'],
          ].map(([title, body]) => (
            <li key={title} className="rounded-2xl border border-line bg-white px-5 py-4">
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="overflow-hidden rounded-3xl bg-ink px-6 py-12 text-white sm:px-10">
          <p className="text-sm font-semibold tracking-[0.16em] text-white/55 uppercase">Start with the catalog</p>
          <h2 className="mt-3 max-w-xl text-4xl text-white">See what is in the warehouse, then apply.</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/catalog" className="btn btn-light px-5 py-3">
              Browse products
            </Link>
            <Link to="/how-it-works" className="btn btn-line px-5 py-3">
              Read how it works
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
