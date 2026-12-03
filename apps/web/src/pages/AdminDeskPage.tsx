import { staffInviteSchema } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';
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
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const permissions = me.data?.data.permissions ?? [];
  const canReview = permissions.includes('identity.reseller.review');
  const canInvite = permissions.includes('identity.staff.manage');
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

  return (
    <section className="mx-auto max-w-5xl px-4 py-16">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Resellers and staff</h1>
      <DeskNav
        links={[
          { to: '/admin', label: 'Resellers', end: true },
          { to: '/admin/catalog', label: 'Catalog' },
          { to: '/admin/stock', label: 'Stock' },
        ]}
      />
      {canReview ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="py-2">Business</th>
                <th>Contact</th>
                <th>Status</th>
                <th> </th>
              </tr>
            </thead>
            <tbody>
              {resellers.isError ? (
                <tr>
                  <td colSpan={4} className="py-3 text-clay">
                    {resellers.error instanceof ApiError ? resellers.error.message : 'Resellers could not be loaded.'}
                  </td>
                </tr>
              ) : null}
              {(resellers.data?.data ?? []).map((row) => (
                <tr key={row.id} className="border-b border-line">
                  <td className="py-3">
                    <div>{row.businessName}</div>
                    <div className="text-ink/60">{row.email}</div>
                  </td>
                  <td>{row.contactName}</td>
                  <td className="capitalize">{row.status}</td>
                  <td className="space-x-2 py-3 text-right">
                    <button type="button" className="btn px-3 py-1 text-sm" onClick={() => review.mutate({ id: row.id, action: 'approve' })}>
                      Approve
                    </button>
                    <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => review.mutate({ id: row.id, action: 'reject' })}>
                      Reject
                    </button>
                    <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => review.mutate({ id: row.id, action: 'suspend' })}>
                      Suspend
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {resellers.data?.data.length === 0 ? <p className="mt-4 text-ink/70">No reseller applications yet.</p> : null}
        </div>
      ) : null}
      {canInvite ? <InviteStaff /> : null}
    </section>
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
    <form className="mt-12 max-w-lg space-y-4" onSubmit={form.handleSubmit((values) => invite.mutate(values))}>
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
