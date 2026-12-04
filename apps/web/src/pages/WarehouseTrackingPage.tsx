import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type RequestRow = {
  id: string;
  resellerOrderReference: string;
  recipientName: string;
  status: string;
  trackingNumber: string | null;
};

export function WarehouseTrackingPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const allowed = me.data?.data.permissions.includes('fulfillment.transition') ?? false;
  const requests = useQuery({
    queryKey: ['fulfillment-requests', 'tracking'],
    queryFn: () => apiFetch<{ data: RequestRow[] }>('/fulfillment-requests'),
    enabled: allowed,
  });
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const save = useMutation({
    mutationFn: ({ id, trackingNumber }: { id: string; trackingNumber: string }) =>
      apiFetch(`/fulfillment-requests/${id}/shipment`, {
        method: 'POST',
        body: JSON.stringify({ trackingNumber }),
      }),
    onSuccess: () => {
      setMessage('Tracking number saved. The stock has not been dispatched.');
      queryClient.invalidateQueries({ queryKey: ['fulfillment-requests'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Tracking is closed</h1>
        <p className="mt-4 text-ink/75">This account cannot record a shipment.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Warehouse</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Tracking</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink/75">
        Record the courier tracking number. This does not dispatch the stock, and it does not mark a delivery as failed.
      </p>
      <div className="mt-4 flex gap-2">
        <Link to="/warehouse/stock" className="btn btn-ghost">
          Stock
        </Link>
        <Link to="/warehouse/queue" className="btn btn-ghost">
          Queue
        </Link>
      </div>
      {message ? <p className="mt-4 text-sm text-pine">{message}</p> : null}
      {save.isError ? (
        <p className="mt-4 text-sm text-clay">{save.error instanceof ApiError ? save.error.message : 'The tracking number could not be saved.'}</p>
      ) : null}
      <div className="mt-8 space-y-3">
        {(requests.data?.data ?? []).map((row) => (
          <article key={row.id} className="grid gap-3 rounded-2xl border border-line bg-white px-4 py-3 sm:grid-cols-[1fr_auto]">
            <div>
              <p className="text-xl">{row.resellerOrderReference}</p>
              <p className="text-sm text-ink/65">
                {row.recipientName} · {row.status.replaceAll('_', ' ')}
                {row.trackingNumber ? ` · ${row.trackingNumber}` : ''}
              </p>
            </div>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const trackingNumber = (numbers[row.id] ?? '').trim();
                if (trackingNumber) save.mutate({ id: row.id, trackingNumber });
              }}
            >
              <input
                className="field w-40"
                placeholder="Tracking number"
                value={numbers[row.id] ?? ''}
                onChange={(event) => setNumbers({ ...numbers, [row.id]: event.target.value })}
              />
              <button className="btn px-4 py-2 text-sm" type="submit" disabled={save.isPending}>
                Save
              </button>
            </form>
          </article>
        ))}
        {requests.data?.data.length === 0 ? <p className="text-ink/70">No fulfillment requests yet.</p> : null}
      </div>
    </section>
  );
}
