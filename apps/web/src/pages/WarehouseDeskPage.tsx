import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DeskFrame, StatCard } from '../components/DeskFrame';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type RequestRow = {
  id: string;
  resellerOrderReference: string;
  recipientName: string;
  status: string;
};

const picking = new Set(['pending', 'confirmed', 'ready_for_picking', 'picking', 'picked']);
const packing = new Set(['packing', 'packed']);
const dispatch = new Set(['ready_for_dispatch', 'dispatched', 'in_transit']);

export function WarehouseDeskPage() {
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const allowed = me.data?.data.permissions.includes('warehouse.access') ?? false;
  const canMove = me.data?.data.permissions.includes('fulfillment.transition') ?? false;
  const overview = useQuery({
    queryKey: ['warehouse-overview'],
    queryFn: () => apiFetch<{ data: { fulfillmentByStatus: Record<string, number> } }>('/warehouse/reports/overview'),
    enabled: me.data?.data.permissions.includes('report.warehouse') ?? false,
  });
  const requests = useQuery({
    queryKey: ['fulfillment-requests', 'queue'],
    queryFn: () => apiFetch<{ data: RequestRow[] }>('/fulfillment-requests'),
    enabled: canMove,
  });

  if (me.isLoading) return <section>Loading the warehouse desk…</section>;
  if (!allowed) {
    return (
      <section>
        <h1 className="text-3xl">Warehouse is closed</h1>
        <p className="mt-3 text-ink/70">This account cannot open the warehouse desk.</p>
      </section>
    );
  }

  const counts = overview.data?.data.fulfillmentByStatus ?? {};
  const rows = requests.data?.data ?? [];
  const lanes = [
    { title: 'Picking', hint: 'Confirm the order and pick the units', match: picking },
    { title: 'Packing', hint: 'Pack the parcel. This is not a charge.', match: packing },
    { title: 'Dispatch', hint: 'Hand the parcel to UK tracked', match: dispatch },
  ];

  return (
    <DeskFrame kicker="Warehouse" title="Picking, packing and dispatch">
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/65">
        This desk shows the parcels assigned to your warehouse. Move each one one step at a time. Dispatch takes the stock out. A return does not put it back.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {lanes.map((lane) => {
          const count = [...lane.match].reduce((sum, status) => sum + (counts[status] ?? 0), 0);
          return <StatCard key={lane.title} label={lane.title} value={overview.data ? String(count) : '—'} hint={lane.hint} />;
        })}
      </div>
      {overview.isError ? (
        <p className="mt-4 text-sm text-clay">{overview.error instanceof ApiError ? overview.error.message : 'The queue figures could not be loaded.'}</p>
      ) : null}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {lanes.map((lane) => {
          const items = rows.filter((row) => lane.match.has(row.status)).slice(0, 5);
          return (
            <section key={lane.title} className="rounded-2xl border border-line bg-white">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="text-lg">{lane.title}</h2>
                <Link to="/warehouse/queue" className="text-sm font-semibold text-pine">
                  Open queue
                </Link>
              </div>
              <div className="divide-y divide-line">
                {items.map((row) => (
                  <div key={row.id} className="px-4 py-3">
                    <p className="font-medium">{row.resellerOrderReference}</p>
                    <p className="text-sm text-ink/60">
                      {row.recipientName} · {row.status.replaceAll('_', ' ')}
                    </p>
                  </div>
                ))}
                {items.length === 0 ? <p className="px-4 py-4 text-sm text-ink/55">Nothing is in this stage.</p> : null}
              </div>
            </section>
          );
        })}
      </div>
    </DeskFrame>
  );
}
