import { useQuery } from '@tanstack/react-query';
import { DeskNav, adminDeskLinks } from '../components/DeskNav';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';

type Row = {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
};

function when(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function ActivityPage() {
  const me = useAccount();
  const allowed = me.data?.data.permissions.includes('audit.read') ?? false;
  const rows = useQuery({
    queryKey: ['activity'],
    queryFn: () => apiFetch<{ data: Row[] }>('/admin/activity'),
    enabled: allowed,
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">The activity log is closed</h1>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Activity</h1>
      <DeskNav links={adminDeskLinks} />
      <p className="mt-4 max-w-2xl text-ink/75">Staff changes to stock, fees, statuses, and adjustments are listed here.</p>
      {rows.isError ? (
        <p className="mt-4 text-sm text-clay">{rows.error instanceof ApiError ? rows.error.message : 'The activity log could not be loaded.'}</p>
      ) : null}
      <div className="mt-8 space-y-3">
        {(rows.data?.data ?? []).map((row) => (
          <p key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
            {row.action} · {row.entityType} · {when(row.createdAt)}
          </p>
        ))}
        {rows.data?.data.length === 0 ? <p className="text-ink/70">No staff changes have been recorded yet.</p> : null}
      </div>
    </section>
  );
}
