import { formatPence } from '@sa/contracts';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Clock3, PackageCheck, Store, Warehouse } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProductMark } from '../components/ProductMark';
import { apiFetch, fetchHealth } from '../lib/api';

const steps = [
  {
    icon: Warehouse,
    title: 'Reserve or purchase',
    body: 'Choose wholesale stock from the catalog. A reservation holds units for 72 hours. A purchase is confirmed only after the full wholesale price is paid online.',
  },
  {
    icon: Store,
    title: 'Sell on your own channel',
    body: 'You sell to your own customers, on your own terms. SA Reseller does not take that payment and does not run a shopper account.',
  },
  {
    icon: PackageCheck,
    title: 'Request fulfillment',
    body: 'Send the delivery details. Parcels to your customer carry your brand. Parcels to you use operational packaging. Delivery is quoted before you confirm.',
  },
];

type Card = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  suggestedRetailMinor: number | null;
  inStock: boolean;
};

export function HomePage() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth, retry: false });
  const products = useQuery({
    queryKey: ['home-catalog'],
    queryFn: () => apiFetch<{ data: Card[] }>('/catalog/products?limit=3&sort=newest'),
  });

  return (
    <div>
      <section className="border-b border-line bg-pine-deep text-paper">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:grid-cols-[1.3fr_0.7fr] md:py-24">
          <div>
            <p className="text-sm tracking-[0.18em] text-paper/70 uppercase">United Kingdom · Pounds sterling</p>
            <h1 className="mt-4 max-w-xl text-5xl leading-[1.02] md:text-7xl">Stock you can sell without holding it yourself.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-paper/80">
              SA Reseller owns the catalog and the warehouse. You reserve or buy at wholesale, sell through your own channels, and we pack and deliver.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/catalog" className="btn bg-paper text-pine-deep">
                Browse the catalog
              </Link>
              <Link to="/register" className="btn btn-clay">
                Apply as a reseller
              </Link>
            </div>
          </div>
          <div className="grid gap-3">
            {(products.data?.data ?? []).slice(0, 3).map((product) => (
              <Link key={product.id} to={`/catalog/product/${product.slug}`} className="grid grid-cols-[4.5rem_1fr] items-center gap-4 rounded-2xl bg-white/10 p-3">
                <div className="scale-90">
                  <ProductMark name={product.name} compact />
                </div>
                <div>
                  <p className="text-xs tracking-widest text-paper/60 uppercase">{product.brandName}</p>
                  <p className="font-display text-2xl">{product.name}</p>
                  <p className="text-sm text-paper/75">
                    {product.suggestedRetailMinor === null ? 'Trade price on request' : `Suggested retail ${formatPence(product.suggestedRetailMinor)}`}
                    {' · '}
                    {product.inStock ? 'In stock' : 'Out of stock'}
                  </p>
                </div>
              </Link>
            ))}
            {products.isLoading ? <p className="text-paper/70">Loading the catalog…</p> : null}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-10 md:grid-cols-3">
        <article className="rounded-3xl bg-mist p-6">
          <Clock3 className="text-clay" />
          <h2 className="mt-4 text-2xl">72 hours</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">A reservation holds the quantity, then releases whatever is still reserved. There is no deposit.</p>
        </article>
        <article className="rounded-3xl bg-mist p-6">
          <BadgeCheck className="text-clay" />
          <h2 className="mt-4 text-2xl">Paid in full</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">Wholesale stock is allocated only after the full amount is paid online to SA Reseller.</p>
        </article>
        <article className="rounded-3xl bg-mist p-6">
          <PackageCheck className="text-clay" />
          <h2 className="mt-4 text-2xl">Your brand</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">Parcels to your customer can show your brand. Packing itself is a warehouse step, not a charge.</p>
        </article>
      </section>

      <section className="border-y border-line bg-white/40">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
          {steps.map((step) => (
            <article key={step.title}>
              <step.icon className="text-clay" />
              <h2 className="mt-4 text-2xl">{step.title}</h2>
              <p className="mt-2 leading-relaxed text-ink/75">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-12">
        <p className="text-sm text-ink/60">
          API {health.isSuccess ? 'reachable' : health.isError ? 'not reachable' : 'checking'}
          {health.data ? ` · database ${health.data.data.database.replaceAll('_', ' ')}` : ''}
        </p>
        <Link to="/how-it-works" className="inline-flex items-center gap-2 text-pine">
          See the workflow <ArrowRight size={18} />
        </Link>
      </section>
    </div>
  );
}
