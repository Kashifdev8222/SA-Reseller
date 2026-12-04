import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';

type Slip = {
  kind: 'reseller_branded' | 'operational';
  resellerOrderReference: string;
  brandName: string | null;
  brandingDetails: string | null;
  logoPath: string | null;
  recipient: {
    recipientName: string;
    phone: string | null;
    line1: string;
    line2: string | null;
    city: string;
    postalCode: string;
    countryCode: string;
    deliveryInstructions: string | null;
  } | null;
  items: { name: string; quantity: number }[];
};

export function ParcelPage() {
  const { id = '' } = useParams();
  const me = useAccount();
  const slip = useQuery({
    queryKey: ['packing-slip', id],
    queryFn: () => apiFetch<{ data: Slip }>(`/fulfillment-requests/${id}/packing-slip`),
    enabled: Boolean(id) && Boolean(me.data),
  });
  const data = slip.data?.data;

  if (me.isLoading || slip.isLoading) return <section className="mx-auto max-w-3xl px-4 py-16">Loading the parcel…</section>;

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Parcel</p>
      {slip.isError ? (
        <p className="mt-4 text-clay">{slip.error instanceof ApiError ? slip.error.message : 'The parcel could not be loaded.'}</p>
      ) : null}
      {data ? (
        <article className="mt-6 rounded-3xl border border-line bg-white p-6">
          {data.kind === 'reseller_branded' ? (
            <header>
              {data.logoPath ? <img src={data.logoPath} alt="" className="mb-4 h-16 w-16 rounded-2xl object-cover" /> : null}
              <h1 className="text-4xl text-pine-deep">{data.brandName || 'Your brand'}</h1>
              {data.brandingDetails ? <p className="mt-2 text-ink/70">{data.brandingDetails}</p> : null}
            </header>
          ) : (
            <header>
              <h1 className="text-4xl text-pine-deep">Warehouse parcel</h1>
              <p className="mt-2 text-ink/70">This parcel goes to the reseller. It does not use the customer-facing brand.</p>
            </header>
          )}
          <p className="mt-6 text-sm text-ink/55">Order reference</p>
          <p className="text-2xl">{data.resellerOrderReference}</p>
          {data.recipient ? (
            <address className="mt-6 not-italic leading-relaxed">
              {data.recipient.recipientName}
              <br />
              {data.recipient.line1}
              {data.recipient.line2 ? <><br />{data.recipient.line2}</> : null}
              <br />
              {data.recipient.city} {data.recipient.postalCode}
              <br />
              {data.recipient.countryCode}
              {data.recipient.phone ? <><br />{data.recipient.phone}</> : null}
              {data.recipient.deliveryInstructions ? <><br />{data.recipient.deliveryInstructions}</> : null}
            </address>
          ) : null}
          <ul className="mt-6 space-y-2">
            {data.items.map((item) => (
              <li key={`${item.name}-${item.quantity}`} className="flex justify-between gap-4 border-t border-line pt-2">
                <span>{item.name}</span>
                <span>{item.quantity}</span>
              </li>
            ))}
          </ul>
          <button className="btn mt-8" type="button" onClick={() => window.print()}>
            Print
          </button>
        </article>
      ) : null}
      <Link to="/app/fulfillment" className="btn btn-ghost mt-6">
        Back to fulfillment
      </Link>
    </section>
  );
}
