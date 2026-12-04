import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type Reservation = {
  id: string;
  status: string;
  expiresAt: string;
  quantity: number;
  grossMinor: number;
  productName: string;
  productSlug: string;
  variantId: string | null;
};

type Purchase = {
  id: string;
  status: string;
  createdAt: string;
  grossMinor: number;
  quantity: number;
  productName: string;
  productSlug: string;
};

const links = [
  { to: '/app', label: 'Profile', end: true },
  { to: '/app/orders', label: 'Reservations' },
];

function when(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function ResellerOrdersPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const active = me.data?.data.reseller?.status === 'active';
  const reservations = useQuery({
    queryKey: ['reservations'],
    queryFn: () => apiFetch<{ data: Reservation[] }>('/reservations'),
    enabled: me.data?.data.permissions.includes('reservation.read') ?? false,
  });
  const purchases = useQuery({
    queryKey: ['purchases'],
    queryFn: () => apiFetch<{ data: Purchase[] }>('/purchases'),
    enabled: me.data?.data.permissions.includes('purchase.read') ?? false,
  });
  const buy = useMutation({
    mutationFn: (row: Reservation) =>
      apiFetch('/purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ variantId: row.variantId, quantity: row.quantity, reservationId: row.id }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
    },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => apiFetch(`/reservations/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Reseller</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Reservations and purchases</h1>
      <DeskNav links={links} />
      {!active ? (
        <p className="mt-6 max-w-2xl text-ink/75">
          This account is {me.data?.data.reseller?.status ?? 'not a reseller'}. Trading stays closed until an administrator marks it active.
        </p>
      ) : (
        <p className="mt-6 max-w-2xl text-ink/75">
          Reservations last 72 hours. Purchases stay awaiting payment until the full wholesale amount is paid online. That payment provider is not connected yet, so nothing here is allocated.
        </p>
      )}

      <h2 className="mt-10 text-3xl">Reservations</h2>
      <div className="mt-4 space-y-3">
        {(reservations.data?.data ?? []).map((row) => (
          <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3">
            <div>
              <Link to={`/catalog/product/${row.productSlug}`} className="text-xl">
                {row.productName}
              </Link>
              <p className="text-sm text-ink/65">
                {row.quantity} · {formatPence(row.grossMinor)} · {row.status} · until {when(row.expiresAt)}
              </p>
            </div>
            {row.status === 'active' ? (
              <div className="flex gap-2">
                <button className="btn px-4 py-2 text-sm" type="button" disabled={!row.variantId || buy.isPending} onClick={() => buy.mutate(row)}>
                  Purchase
                </button>
                <button className="btn btn-ghost px-4 py-2 text-sm" type="button" onClick={() => cancel.mutate(row.id)}>
                  Cancel
                </button>
              </div>
            ) : null}
          </article>
        ))}
        {reservations.data?.data.length === 0 ? <p className="text-ink/70">No reservations yet.</p> : null}
        {cancel.isError ? <p className="text-sm text-clay">{cancel.error instanceof ApiError ? cancel.error.message : 'Cancel failed'}</p> : null}
        {buy.isError ? <p className="text-sm text-clay">{buy.error instanceof ApiError ? buy.error.message : 'Purchase failed'}</p> : null}
        {buy.isSuccess ? <p className="text-sm text-pine">Purchase saved as awaiting payment. Stock stays reserved until checkout, and checkout is not connected yet.</p> : null}
      </div>

      <h2 className="mt-10 text-3xl">Purchases</h2>
      <div className="mt-4 space-y-3">
        {(purchases.data?.data ?? []).map((row) => (
          <article key={row.id} className="rounded-2xl border border-line bg-white/70 px-4 py-3">
            <p className="text-xl">{row.productName}</p>
            <p className="text-sm text-ink/65">
              {row.quantity} · {formatPence(row.grossMinor)} · {row.status.replaceAll('_', ' ')} · {when(row.createdAt)}
            </p>
          </article>
        ))}
        {purchases.data?.data.length === 0 ? <p className="text-ink/70">No purchases yet.</p> : null}
      </div>
      <Link to="/catalog" className="btn mt-8">
        Back to the catalog
      </Link>
    </section>
  );
}
