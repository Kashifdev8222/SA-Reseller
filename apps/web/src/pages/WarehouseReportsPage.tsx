import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

export function WarehouseReportsPage() {
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const allowed = me.data?.data.permissions.includes('report.warehouse') ?? false;
  const overview = useQuery({
    queryKey: ['warehouse-overview'],
    queryFn: () => apiFetch<{ data: { fulfillmentByStatus: Record<string, number> } }>('/warehouse/reports/overview'),
    enabled: allowed,
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">The warehouse report is closed</h1>
      </section>
    );
  }

  const counts = overview.data?.data.fulfillmentByStatus ?? {};

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Warehouse</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Queue report</h1>
      <p className="mt-4 max-w-2xl text-ink/75">This count includes only the warehouses assigned to this sign-in. An administrator sees every warehouse.</p>
      <Link to="/warehouse/queue" className="btn btn-ghost mt-4">
        Queue
      </Link>
      {overview.isError ? (
        <p className="mt-4 text-sm text-clay">{overview.error instanceof ApiError ? overview.error.message : 'The report could not be loaded.'}</p>
      ) : null}
      <div className="mt-8 space-y-3">
        {Object.entries(counts).map(([status, count]) => (
          <p key={status} className="rounded-2xl border border-line bg-white px-4 py-3 text-xl">
            {status.replaceAll('_', ' ')} · {count}
          </p>
        ))}
        {overview.isSuccess && Object.keys(counts).length === 0 ? <p className="text-ink/70">Nothing is in the assigned queue.</p> : null}
      </div>
    </section>
  );
}
