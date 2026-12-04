import { formatPence, resellerProfileSchema, type ResellerProfileInput } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Boxes, Package, Truck } from 'lucide-react';
import { resellerDeskLinks } from '../components/DeskNav';
import { DeskFrame, DeskWelcome, StatCard, deskGreeting } from '../components/DeskFrame';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';
import { zodFormResolver } from '../lib/form';

export function ResellerDeskPage() {
  const queryClient = useQueryClient();
  const me = useAccount();
  const profile = me.data?.data.reseller;
  const active = profile?.status === 'active';
  const permissions = me.data?.data.permissions ?? [];
  const overview = useQuery({
    queryKey: ['reseller-overview'],
    queryFn: () =>
      apiFetch<{ data: { openAllocations: number; openFulfillments: number; amountDueMinor: number } }>('/reports/overview'),
    enabled: active,
  });
  const reservations = useQuery({
    queryKey: ['reservations'],
    queryFn: () =>
      apiFetch<{ data: { id: string; status: string; productName: string; quantity: number; grossMinor: number }[] }>('/reservations'),
    enabled: active && permissions.includes('reservation.read'),
  });
  const purchases = useQuery({
    queryKey: ['purchases'],
    queryFn: () =>
      apiFetch<{ data: { id: string; status: string; productName: string; quantity: number; grossMinor: number }[] }>('/purchases'),
    enabled: active && permissions.includes('purchase.read'),
  });
  const sends = useQuery({
    queryKey: ['fulfillment-requests', 'dashboard'],
    queryFn: () =>
      apiFetch<{ data: { id: string; resellerOrderReference: string; status: string; recipientName: string }[] }>('/fulfillment-requests'),
    enabled: active && permissions.includes('fulfillment.read'),
  });
  const form = useForm<ResellerProfileInput>({
    resolver: zodFormResolver(resellerProfileSchema),
    defaultValues: {
      businessName: '',
      contactName: '',
      phone: '',
      brandName: '',
      brandingDetails: '',
    },
  });

  useEffect(() => {
    if (!profile) return;
    form.reset({
      businessName: profile.businessName,
      contactName: profile.contactName,
      phone: profile.phone ?? '',
      brandName: profile.brandName ?? '',
      brandingDetails: profile.brandingDetails ?? '',
    });
  }, [profile, form]);

  const save = useMutation({
    mutationFn: (values: ResellerProfileInput) =>
      apiFetch('/me/reseller-profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...values,
          phone: values.phone || null,
          brandName: values.brandName || null,
          brandingDetails: values.brandingDetails || null,
        }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  if (me.isLoading) return <section className="mx-auto max-w-3xl px-4 py-16">Loading your account…</section>;
  if (me.isError) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Account unavailable</h1>
        <p className="mt-4 text-ink/75">{me.error instanceof ApiError ? me.error.message : 'Sign in again.'}</p>
      </section>
    );
  }

  if (!profile && me.data?.data.permissions.includes('admin.access')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-sm tracking-[0.16em] text-pine uppercase">Signed in</p>
        <h1 className="mt-2 text-4xl text-pine-deep">Admin account</h1>
        <p className="mt-4 leading-relaxed text-ink/75">
          This account manages resellers and staff. Open Admin to approve applications and send invitations.
        </p>
        <Link to="/admin" className="mt-6 inline-block rounded-full bg-pine px-5 py-3 text-paper">
          Open admin
        </Link>
      </section>
    );
  }

  const status = profile?.status ?? 'pending';
  const tradingClosed = status !== 'active';

  const figures = overview.data?.data;

  const who = profile?.contactName || profile?.businessName || 'Vendor';

  return (
    <DeskFrame links={resellerDeskLinks} plain>
      <DeskWelcome
        greeting={deskGreeting()}
        title={profile?.businessName || 'Your orders'}
        detail={
          tradingClosed
            ? `You are signed in as a vendor, ${who}. This account is ${status}. Reserving, paying, and sending stay closed until an owner approves it. The owner desk is a separate login.`
            : 'Choose products, reserve them for 72 hours or pay the wholesale price, then send the parcel to your customer. RA Reseller packs and delivers. Packing has no separate charge.'
        }
        action={
          tradingClosed ? (
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-800 capitalize">{status}</span>
          ) : (
            <Link to="/catalog" className="btn px-4 py-2.5 text-sm">Choose products</Link>
          )
        }
      />
      {tradingClosed ? null : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/app/orders" className="btn btn-ghost px-4 py-2 text-sm">Reserve or pay</Link>
          <Link to="/app/fulfillment" className="btn btn-ghost px-4 py-2 text-sm">Send to a customer</Link>
          <Link to="/app/statement" className="btn btn-ghost px-4 py-2 text-sm">Statement</Link>
        </div>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="Paid stock" value={figures ? String(figures.openAllocations) : '—'} hint="Ready to send after payment" icon={<Boxes size={16} />} />
        <StatCard label="Open sends" value={figures ? String(figures.openFulfillments) : '—'} hint="Parcels not yet finished" icon={<Truck size={16} />} />
        <StatCard label="Amount due" value={figures ? formatPence(figures.amountDueMinor) : '—'} hint="What you owe RA Reseller" icon={<Package size={16} />} />
      </div>
      <div className="mt-6 grid gap-3 lg:grid-cols-3">
        <Recent title="Reservations" empty="No reservations yet." rows={(reservations.data?.data ?? []).slice(0, 5).map((row) => ({
          id: row.id,
          title: row.productName,
          meta: `${row.quantity} · ${formatPence(row.grossMinor)} · ${row.status.replaceAll('_', ' ')}`,
        }))} />
        <Recent title="Purchases" empty="No purchases yet." rows={(purchases.data?.data ?? []).slice(0, 5).map((row) => ({
          id: row.id,
          title: row.productName,
          meta: `${row.quantity} · ${formatPence(row.grossMinor)} · ${row.status.replaceAll('_', ' ')}`,
        }))} />
        <Recent title="Sends" empty="No parcels yet." rows={(sends.data?.data ?? []).slice(0, 5).map((row) => ({
          id: row.id,
          title: row.resellerOrderReference,
          meta: `${row.recipientName} · ${row.status.replaceAll('_', ' ')}`,
        }))} />
      </div>
      <form className="mt-8 grid gap-4 rounded-3xl border border-line bg-white p-5" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <div>
          <h2 className="text-2xl">Business and parcel brand</h2>
          <p className="mt-1 text-sm text-ink/60">The brand name is what your customer sees on a direct parcel.</p>
        </div>
        <label className="text-sm">
          Business name
          <input className="field mt-1" {...form.register('businessName')} />
        </label>
        <label className="text-sm">
          Contact name
          <input className="field mt-1" {...form.register('contactName')} />
        </label>
        <label className="text-sm">
          Phone
          <input className="field mt-1" {...form.register('phone')} />
        </label>
        <label className="text-sm">
          Brand name on parcels
          <input className="field mt-1" {...form.register('brandName')} />
        </label>
        <label className="text-sm">
          Branding details
          <textarea className="field mt-1" rows={3} {...form.register('brandingDetails')} />
        </label>
        {save.isError ? (
          <p className="text-sm text-clay">{save.error instanceof ApiError ? save.error.message : 'Save failed'}</p>
        ) : null}
        {save.isSuccess ? <p className="text-sm text-pine">Profile saved.</p> : null}
        <button type="submit" className="w-fit rounded-full bg-pine px-5 py-3 text-paper" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </DeskFrame>
  );
}

function Recent({ title, empty, rows }: { title: string; empty: string; rows: { id: string; title: string; meta: string }[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <h2 className="bg-pine px-4 py-3 text-sm font-semibold text-white">{title}</h2>
      <div className="divide-y divide-line">
        {rows.map((row) => (
          <div key={row.id} className="px-4 py-3">
            <p className="font-medium">{row.title}</p>
            <p className="text-sm text-ink/60">{row.meta}</p>
          </div>
        ))}
        {rows.length === 0 ? <p className="px-4 py-4 text-sm text-ink/55">{empty}</p> : null}
      </div>
    </section>
  );
}
