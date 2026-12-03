import { useQuery } from '@tanstack/react-query';
import { ArrowRight, PackageCheck, Store, Warehouse } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchHealth } from '../lib/api';

const steps = [
  {
    icon: Warehouse,
    title: 'Reserve or purchase',
    body: 'Choose wholesale stock from the SA Reseller catalog. A reservation holds units for 72 hours. A purchase is confirmed only after the full wholesale price is paid online.',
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

export function HomePage() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth, retry: false });

  return (
    <div>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1.4fr_0.8fr] md:py-24">
        <div>
          <p className="text-sm font-medium tracking-[0.16em] text-pine uppercase">Wholesale, then fulfillment</p>
          <h1 className="mt-3 max-w-xl text-5xl leading-[1.05] text-pine-deep md:text-6xl">
            Stock you can sell without holding it yourself.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/80">
            SA Reseller owns the catalog and the warehouse. You reserve or buy at wholesale, sell through your own
            channels, and we pack and deliver.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="rounded-full bg-pine px-5 py-3 text-paper">
              Apply as a reseller
            </Link>
            <Link to="/how-it-works" className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-3">
              See the workflow <ArrowRight size={18} />
            </Link>
          </div>
        </div>
        <aside className="rounded-3xl border border-line bg-mist p-6">
          <p className="text-sm text-ink/60">What this platform is</p>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed">
            <li>One catalog, supplied and stored by SA Reseller.</li>
            <li>Wholesale prices in pounds sterling.</li>
            <li>Reservations last 72 hours, then unused quantity returns.</li>
            <li>Direct-to-customer parcels can show your logo and brand name.</li>
            <li>Packing is a warehouse step. It is not a charge.</li>
          </ul>
          <p className="mt-6 text-xs text-ink/50">
            API {health.isSuccess ? 'reachable' : health.isError ? 'not reachable' : 'checking'}
            {health.data ? ` · database ${health.data.data.database.replaceAll('_', ' ')}` : ''}
          </p>
        </aside>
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
    </div>
  );
}
