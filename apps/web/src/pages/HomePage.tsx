import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton } from '../components/ProductCard';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

const steps = [
  {
    number: '01',
    title: 'Choose from the catalog',
    body: 'The products are already in our warehouse. You pick what you want to sell. You do not upload your own stock.',
  },
  {
    number: '02',
    title: 'Open a vendor account',
    body: 'Anyone can apply. The account stays pending until we approve it. After that you can reserve stock and pay.',
  },
  {
    number: '03',
    title: 'Reserve, or pay wholesale',
    body: 'A reservation holds the units for 72 hours and takes no deposit. A purchase is the full wholesale price, paid online, before the stock is yours to send.',
  },
  {
    number: '04',
    title: 'We pack and deliver',
    body: 'Send us the customer’s name and address. We pack the order and deliver it in the UK. Delivery is charged separately. Packing is not an extra fee.',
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
    <div>
      <section className="relative isolate min-h-[640px] overflow-hidden bg-ink text-white">
        <img
          src="/catalog/table-lamp.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[72%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/15" />
        <div className="relative mx-auto flex min-h-[640px] max-w-7xl items-end px-4 pt-16 pb-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-[0.18em] text-white/70 uppercase">UK wholesale warehouse</p>
            <h1 className="mt-4 max-w-xl text-5xl leading-[1.02] font-extrabold tracking-tight sm:text-6xl">
              Sell from our stock. We store it and send it.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/80">
              RA Reseller keeps the goods in the United Kingdom. You sell them on your own shop. Your customer pays you. We pack the order and deliver it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn btn-light px-5 py-3 text-base">
                View the catalog
              </Link>
              <Link to="/register" className="btn btn-line px-5 py-3 text-base">
                Apply for an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-16 max-w-7xl px-4">
        <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_rgba(17,17,17,0.12)] sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Our catalog', 'We list the products. You choose what to offer.'],
            ['Vendor account', 'Apply first. Trading opens after we approve you.'],
            ['72-hour reserve', 'Hold the units with no deposit while you take the sale.'],
            ['UK delivery', 'We pack and send. Delivery is priced on its own.'],
          ].map(([title, body]) => (
            <div key={title} className="border-line px-6 py-6 sm:border-l sm:first:border-l-0">
              <p className="text-lg font-bold tracking-tight">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">How an order works</p>
          <h2 className="mt-2 text-4xl">From your sale to our warehouse</h2>
          <p className="mt-3 leading-relaxed text-ink/65">
            Your customer never signs up here. They buy from you. You use this site to take the stock and ask us to deliver.
          </p>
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

      <section className="mx-auto max-w-7xl px-4 pb-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Warehouse</p>
            <h2 className="mt-2 text-4xl">Products ready to sell</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/55">
              The price on this page is a suggested retail price. An approved vendor sees the wholesale price after signing in.
            </p>
          </div>
          <Link to="/catalog" className="shrink-0 text-sm font-semibold text-pine">
            See the full catalog
          </Link>
        </div>
        {products.isError ? <p className="mt-6 text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {products.isLoading
            ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
            : featured.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">Categories</p>
          <h2 className="mt-2 text-4xl">Shop by what you sell</h2>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(categories.data?.data ?? []).map((category) => {
            const cover = coverByCategory.get(category.slug);
            return (
              <Link key={category.id} to={`/catalog/${category.slug}`} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-ink">
                {cover ? (
                  <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                ) : (
                  <span className="absolute inset-0 bg-[#1c1c1c]" />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
                <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-semibold text-white">{category.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-stretch gap-8 px-4 pb-8 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-8 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-10">
          <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">For vendors</p>
          <h2 className="mt-2 text-4xl">Use the warehouse for your own orders</h2>
          <p className="mt-4 leading-relaxed text-ink/70">
            When a customer orders on your website, marketplace, or social shop, come here for the stock. Reserve it or pay the wholesale price, then tell us where to send the parcel. A parcel to your customer can show your brand. It does not show what you paid us.
          </p>
          <Link to="/register" className="btn mt-6">
            Apply as a vendor
          </Link>
        </div>
        <ul className="grid gap-3">
          {[
            ['Your customer', 'Pays you, on your own shop. They do not pay RA Reseller and they do not need an account here.'],
            ['Wholesale', 'You pay the full wholesale price online before the stock is allocated to you.'],
            ['Delivery', 'We set the delivery price. If no price is saved, the parcel cannot be confirmed. Paying for the goods does not pay the delivery.'],
            ['Packing', 'The warehouse packs the order. There is no separate packing charge.'],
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
          <p className="text-sm font-semibold tracking-[0.16em] text-white/55 uppercase">Open to browse</p>
          <h2 className="mt-3 max-w-xl text-4xl text-white">Look through the warehouse before you apply.</h2>
          <p className="mt-4 max-w-xl text-white/70">The catalog does not need an account. An account is needed when you want to reserve, pay, or ask us to deliver.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/catalog" className="btn btn-light px-5 py-3">
              Browse products
            </Link>
            <Link to="/how-it-works" className="btn btn-line px-5 py-3">
              How delivery works
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
