import { formatPence } from '@sa/contracts';
import { useQuery } from '@tanstack/react-query';
import { DeskNav, adminDeskLinks } from '../components/DeskNav';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';

type Overview = {
  stockOnHand: number;
  openReservations: number;
  purchasesAwaitingPayment: number;
  purchasesConfirmed: number;
  fulfillmentByStatus: Record<string, number>;
  recordedRevenueMinor: number;
};

export function AdminReportsPage() {
  const me = useAccount();
  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<{ data: Overview }>('/admin/reports/overview'),
    enabled: me.data?.data.permissions.includes('report.admin') ?? false,
  });
  const allowed = me.data?.data.permissions.includes('report.admin') ?? false;

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Reports are closed</h1>
      </section>
    );
  }

  const data = overview.data?.data;

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Overview</h1>
      <DeskNav links={adminDeskLinks} />
      {overview.isError ? (
        <p className="mt-4 text-sm text-clay">{overview.error instanceof ApiError ? overview.error.message : 'The overview could not be loaded.'}</p>
      ) : null}
      {data ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Card label="Stock on hand" value={String(data.stockOnHand)} />
          <Card label="Open reservations" value={String(data.openReservations)} />
          <Card label="Purchases awaiting payment" value={String(data.purchasesAwaitingPayment)} />
          <Card label="Confirmed purchases" value={String(data.purchasesConfirmed)} />
          <Card label="Recorded revenue" value={formatPence(data.recordedRevenueMinor)} />
          <Card
            label="Fulfillment queue"
            value={Object.entries(data.fulfillmentByStatus)
              .map(([status, count]) => `${status.replaceAll('_', ' ')} ${count}`)
              .join(', ') || 'None'}
          />
        </div>
      ) : null}
    </section>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-line bg-white px-4 py-3">
      <p className="text-sm text-ink/60">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
    </article>
  );
}
