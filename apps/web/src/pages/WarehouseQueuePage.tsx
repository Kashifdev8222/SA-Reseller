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

const nextStatus: Record<string, string> = {
  pending: 'confirmed',
  confirmed: 'ready_for_picking',
  ready_for_picking: 'picking',
  picking: 'picked',
  picked: 'packing',
  packing: 'packed',
  packed: 'ready_for_dispatch',
  ready_for_dispatch: 'dispatched',
  dispatched: 'in_transit',
  in_transit: 'delivered',
};

function label(status: string) {
  return status.replaceAll('_', ' ');
}

export function WarehouseQueuePage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const allowed = me.data?.data.permissions.includes('fulfillment.transition') ?? false;
  const requests = useQuery({
    queryKey: ['fulfillment-requests', 'queue'],
    queryFn: () => apiFetch<{ data: RequestRow[] }>('/fulfillment-requests'),
    enabled: allowed,
  });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const move = useMutation({
    mutationFn: ({ id, toStatus, note }: { id: string; toStatus: string; note: string }) =>
      apiFetch(`/fulfillment-requests/${id}/transition`, {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ toStatus, note }),
      }),
    onSuccess: () => {
      setMessage('Status saved.');
      queryClient.invalidateQueries({ queryKey: ['fulfillment-requests'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">The queue is closed</h1>
        <p className="mt-4 text-ink/75">This account cannot move a fulfillment status.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Warehouse</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Queue</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink/75">
        Move each request one step at a time. Dispatch takes the stock out of the warehouse. A failed delivery charges the reseller only when a failed-delivery price is saved. If none is saved, the failure is recorded and no fee is added. Returned does not put the stock back.
      </p>
      <div className="mt-4 flex gap-2">
        <Link to="/warehouse/stock" className="btn btn-ghost">
          Stock
        </Link>
        <Link to="/warehouse/tracking" className="btn btn-ghost">
          Tracking
        </Link>
      </div>
      {message ? <p className="mt-4 text-sm text-pine">{message}</p> : null}
      {move.isError ? (
        <p className="mt-4 text-sm text-clay">{move.error instanceof ApiError ? move.error.message : 'The status could not be saved.'}</p>
      ) : null}
      <div className="mt-8 space-y-3">
        {(requests.data?.data ?? []).map((row) => {
          const forward = nextStatus[row.status];
          const canFail = row.status === 'dispatched' || row.status === 'in_transit';
          const canReturn = row.status === 'delivered' || row.status === 'failed_delivery';
          return (
            <article key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-xl">{row.resellerOrderReference}</p>
              <p className="text-sm text-ink/65">
                {row.recipientName} · {label(row.status)}
                {row.trackingNumber ? ` · ${row.trackingNumber}` : ''}
              </p>
              <label className="mt-3 block text-sm">
                Note
                <input
                  className="field mt-1"
                  value={notes[row.id] ?? ''}
                  onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {forward ? (
                  <button
                    className="btn px-4 py-2 text-sm"
                    type="button"
                    disabled={move.isPending}
                    onClick={() => move.mutate({ id: row.id, toStatus: forward, note: notes[row.id] ?? '' })}
                  >
                    Move to {label(forward)}
                  </button>
                ) : null}
                {canFail ? (
                  <button
                    className="btn btn-ghost px-4 py-2 text-sm"
                    type="button"
                    disabled={move.isPending}
                    onClick={() => move.mutate({ id: row.id, toStatus: 'failed_delivery', note: notes[row.id] ?? '' })}
                  >
                    Failed delivery
                  </button>
                ) : null}
                {canReturn ? (
                  <button
                    className="btn btn-ghost px-4 py-2 text-sm"
                    type="button"
                    disabled={move.isPending}
                    onClick={() => move.mutate({ id: row.id, toStatus: 'returned', note: notes[row.id] ?? '' })}
                  >
                    Returned
                  </button>
                ) : null}
              </div>
            </article>
          );
        })}
        {requests.data?.data.length === 0 ? <p className="text-ink/70">No fulfillment requests yet.</p> : null}
      </div>
    </section>
  );
}
