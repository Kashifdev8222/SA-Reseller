import { formatPence, staffInviteSchema } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Clock3, Package, PoundSterling, Truck, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import { adminDeskLinks } from '../components/DeskNav';
import { DeskFrame, DeskWelcome, StatCard, deskGreeting } from '../components/DeskFrame';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';
import { zodFormResolver } from '../lib/form';

type ResellerRow = {
  id: string;
  status: string;
  businessName: string;
  contactName: string;
  email: string;
};

type InviteInput = z.infer<typeof staffInviteSchema>;

export function AdminDeskPage() {
  const queryClient = useQueryClient();
  const me = useAccount();
  const permissions = me.data?.data.permissions ?? [];
  const canReview = permissions.includes('identity.reseller.review');
  const canInvite = permissions.includes('identity.staff.manage');
  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      apiFetch<{
        data: {
          stockOnHand: number;
          openReservations: number;
          purchasesAwaitingPayment: number;
          purchasesConfirmed: number;
          fulfillmentByStatus: Record<string, number>;
          recordedRevenueMinor: number;
        };
      }>('/admin/reports/overview'),
    enabled: permissions.includes('report.admin'),
  });
  const resellers = useQuery({
    queryKey: ['admin-resellers'],
    queryFn: () => apiFetch<{ data: ResellerRow[] }>('/admin/resellers'),
    enabled: canReview,
  });
  const review = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' | 'suspend' }) =>
      apiFetch(`/admin/resellers/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-resellers'] }),
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading the admin desk…</section>;
  if (!permissions.includes('admin.access')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Admin is closed</h1>
        <p className="mt-4 text-ink/75">This account does not have admin access.</p>
      </section>
    );
  }

  const stats = overview.data?.data;
  const queueCount = stats
    ? Object.values(stats.fulfillmentByStatus).reduce((sum, count) => sum + count, 0)
    : 0;
  const pending = (resellers.data?.data ?? []).filter((row) => row.status === 'pending').length;

  const name = me.data?.data.fullName || 'Owner';

  return (
    <DeskFrame links={adminDeskLinks} plain>
      <DeskWelcome
        greeting={deskGreeting()}
        title={`Inventory and overview`}
        detail={`${name}, this desk lists the warehouse stock, the vendors waiting for approval, and the parcels in progress. Packing is warehouse work and has no separate charge.`}
        action={
          <Link to="/admin/catalog" className="btn px-4 py-2.5 text-sm">
            Add a product
          </Link>
        }
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/admin/stock" className="btn btn-ghost px-4 py-2 text-sm">Record stock</Link>
        <Link to="/admin/delivery" className="btn btn-ghost px-4 py-2 text-sm">Set delivery price</Link>
        <Link to="/warehouse/queue" className="btn btn-ghost px-4 py-2 text-sm">Open dispatch</Link>
        <Link to="/admin/reports" className="btn btn-ghost px-4 py-2 text-sm">View reports</Link>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Stock on hand" value={stats ? String(stats.stockOnHand) : '—'} hint="Units in the warehouse" icon={<Boxes size={16} />} />
        <StatCard label="Open reservations" value={stats ? String(stats.openReservations) : '—'} hint="Held for 72 hours" icon={<Clock3 size={16} />} />
        <StatCard label="Awaiting payment" value={stats ? String(stats.purchasesAwaitingPayment) : '—'} hint="Not allocated until Stripe pays" icon={<Package size={16} />} />
        <StatCard label="Recorded revenue" value={stats ? formatPence(stats.recordedRevenueMinor) : '—'} hint="Wholesale paid to RA Reseller" icon={<PoundSterling size={16} />} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <StatCard label="Confirmed purchases" value={stats ? String(stats.purchasesConfirmed) : '—'} hint="Paid and allocated" icon={<Truck size={16} />} />
        <StatCard label="Vendor applications" value={resellers.data ? String(pending) : '—'} hint={stats ? `${queueCount} sends on the books` : 'Waiting for the overview'} icon={<Users size={16} />} />
      </div>
      {overview.isError ? (
        <p className="mt-4 text-sm text-clay">{overview.error instanceof ApiError ? overview.error.message : 'The figures could not be loaded.'}</p>
      ) : null}
      {stats ? (
        <section className="mt-6 rounded-2xl border border-line bg-white p-5">
          <h2 className="text-lg">Sends by stage</h2>
          <div className="mt-4 grid gap-2">
            {Object.entries(stats.fulfillmentByStatus).map(([status, count]) => (
              <div key={status} className="grid grid-cols-[10rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                <span className="capitalize text-ink/70">{status.replaceAll('_', ' ')}</span>
                <span className="h-2 overflow-hidden rounded-full bg-mist">
                  <span className="block h-full rounded-full bg-pine" style={{ width: queueCount && count ? `${(count / queueCount) * 100}%` : '0%' }} />
                </span>
                <span className="text-right font-semibold">{count}</span>
              </div>
            ))}
            {Object.keys(stats.fulfillmentByStatus).length === 0 ? <p className="text-sm text-ink/55">No sends yet.</p> : null}
          </div>
        </section>
      ) : null}

      {canReview ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-4 py-4">
            <div>
              <h2 className="text-lg">Vendor accounts</h2>
              <p className="mt-1 text-sm text-ink/60">Approve an account before that vendor can reserve, pay, or send.</p>
            </div>
            <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-semibold text-pine">{pending} pending</span>
          </div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-pine text-white">
                <th className="px-4 py-3 font-semibold">Business</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {resellers.isError ? (
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-clay">
                    {resellers.error instanceof ApiError ? resellers.error.message : 'Vendors could not be loaded.'}
                  </td>
                </tr>
              ) : null}
              {(resellers.data?.data ?? []).map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0 odd:bg-white even:bg-[#f8fafc]">
                  <td className="px-4 py-3">
                    <div className="font-medium">{row.businessName}</div>
                    <div className="text-ink/60">{row.email}</div>
                  </td>
                  <td className="px-4 py-3">{row.contactName}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${row.status === 'active' ? 'bg-emerald-50 text-ok' : row.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-mist text-ink/60'}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      {row.status === 'active' ? (
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-ok">Approved</span>
                      ) : (
                        <button type="button" className="btn px-3 py-1 text-sm" disabled={review.isPending} onClick={() => review.mutate({ id: row.id, action: 'approve' })}>
                          {row.status === 'suspended' ? 'Approve again' : 'Approve'}
                        </button>
                      )}
                      {row.status === 'pending' ? (
                        <button type="button" className="btn btn-ghost px-3 py-1 text-sm" disabled={review.isPending} onClick={() => review.mutate({ id: row.id, action: 'reject' })}>
                          Reject
                        </button>
                      ) : null}
                      {row.status === 'active' ? (
                        <button type="button" className="btn btn-ghost px-3 py-1 text-sm" disabled={review.isPending} onClick={() => review.mutate({ id: row.id, action: 'suspend' })}>
                          Suspend
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {resellers.data?.data.length === 0 ? <p className="px-4 py-4 text-ink/70">No vendor applications yet.</p> : null}
        </div>
      ) : null}
      {canInvite ? <InviteStaff /> : null}
    </DeskFrame>
  );
}

function InviteStaff() {
  const [message, setMessage] = useState('');
  const form = useForm<InviteInput>({
    resolver: zodFormResolver(staffInviteSchema),
    defaultValues: { email: '', fullName: '', role: 'warehouse_staff' },
  });
  const invite = useMutation({
    mutationFn: (values: InviteInput) =>
      apiFetch('/admin/staff', { method: 'POST', body: JSON.stringify(values) }),
    onSuccess: () => {
      setMessage('Invitation sent.');
      form.reset({ email: '', fullName: '', role: 'warehouse_staff' });
    },
  });

  return (
    <form className="mt-8 max-w-lg space-y-4 rounded-3xl border border-line bg-white p-5" onSubmit={form.handleSubmit((values) => invite.mutate(values))}>
      <h2 className="text-2xl">Invite staff</h2>
      <p className="text-sm text-ink/70">Staff do not go through public registration. They receive an email invitation.</p>
      <label className="block text-sm">
        Name
        <input className="field mt-1" {...form.register('fullName')} />
      </label>
      <label className="block text-sm">
        Email
        <input type="email" className="field mt-1" {...form.register('email')} />
      </label>
      <label className="block text-sm">
        Role
        <select className="field mt-1" {...form.register('role')}>
          <option value="warehouse_staff">Warehouse staff</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </label>
      {invite.isError ? (
        <p className="text-sm text-clay">{invite.error instanceof ApiError ? invite.error.message : 'Invite failed'}</p>
      ) : null}
      {message ? <p className="text-sm text-pine">{message}</p> : null}
      <button type="submit" className="rounded-full bg-pine px-5 py-3 text-paper" disabled={invite.isPending}>
        {invite.isPending ? 'Sending…' : 'Send invitation'}
      </button>
    </form>
  );
}
