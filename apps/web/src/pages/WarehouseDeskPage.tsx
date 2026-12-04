import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DeskFrame, DeskWelcome, StatCard, deskGreeting } from '../components/DeskFrame';
import { ClipboardList, Package, Truck } from 'lucide-react';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';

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
  const me = useAccount();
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
    { step: '1', title: 'Picking', hint: 'Confirm the order and pick the units', match: picking, icon: <ClipboardList size={16} />, tone: 'bg-pine' },
    { step: '2', title: 'Packing', hint: 'Pack the parcel. This is not a charge.', match: packing, icon: <Package size={16} />, tone: 'bg-amber-500' },
    { step: '3', title: 'Dispatch', hint: 'Hand the parcel to UK tracked', match: dispatch, icon: <Truck size={16} />, tone: 'bg-ok' },
  ];
  const laneCounts = lanes.map((lane) => ({
    ...lane,
    count: [...lane.match].reduce((sum, status) => sum + (counts[status] ?? 0), 0),
  }));
  const busiest = Math.max(1, ...laneCounts.map((lane) => lane.count));

  return (
    <DeskFrame plain>
      <DeskWelcome
        greeting={deskGreeting()}
        title="Picking, packing and dispatch"
        detail="Move each parcel one step at a time. Dispatch takes the stock out. A return does not put it back. Packing has no separate charge."
        action={
          <Link to="/warehouse/queue" className="btn px-4 py-2.5 text-sm">
            Open the queue
          </Link>
        }
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {laneCounts.map((lane) => (
          <StatCard key={lane.title} label={lane.title} value={overview.data ? String(lane.count) : '—'} hint={lane.hint} icon={lane.icon} />
        ))}
      </div>
      {overview.isError ? (
        <p className="mt-4 text-sm text-clay">{overview.error instanceof ApiError ? overview.error.message : 'The queue figures could not be loaded.'}</p>
      ) : null}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {laneCounts.map((lane) => {
          const items = rows.filter((row) => lane.match.has(row.status)).slice(0, 5);
          return (
            <section key={lane.title} className="overflow-hidden rounded-2xl border border-line bg-white">
              <div className="flex items-center justify-between bg-pine px-4 py-3 text-white">
                <h2 className="text-sm font-semibold">
                  {lane.step}. {lane.title}
                </h2>
                <Link to="/warehouse/queue" className="text-xs font-semibold text-white/90">
                  Open queue
                </Link>
              </div>
              <div className="px-4 pt-3">
                <div className="h-2 overflow-hidden rounded-full bg-mist">
                  <div className={`h-full ${lane.tone}`} style={{ width: overview.data ? `${(lane.count / busiest) * 100}%` : '0%' }} />
                </div>
              </div>
              <div className="mt-2 divide-y divide-line">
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
