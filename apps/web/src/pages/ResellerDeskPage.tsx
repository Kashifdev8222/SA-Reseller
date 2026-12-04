import { formatPence, resellerProfileSchema, type ResellerProfileInput } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { DeskNav, resellerDeskLinks } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';
import { zodFormResolver } from '../lib/form';

export function ResellerDeskPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const profile = me.data?.data.reseller;
  const overview = useQuery({
    queryKey: ['reseller-overview'],
    queryFn: () =>
      apiFetch<{ data: { openAllocations: number; openFulfillments: number; amountDueMinor: number } }>('/reports/overview'),
    enabled: profile?.status === 'active',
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

  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Reseller</p>
      <h1 className="mt-2 text-4xl text-pine-deep">{profile?.businessName || 'Your business'}</h1>
      <p className="mt-4 leading-relaxed text-ink/75">
        {tradingClosed
          ? `This account is ${status}. You can keep your profile up to date. Reserving, purchasing, and fulfillment stay closed until the account is active.`
          : 'Your account is active. Reserve stock for 72 hours, or purchase and pay the full wholesale amount with Stripe. UK tracked is available once an admin saves a delivery price.'}
      </p>
      <DeskNav links={[...resellerDeskLinks, { to: '/catalog', label: 'Catalog' }]} />
      {overview.data ? (
        <p className="mt-4 text-ink/75">
          Open paid stock {overview.data.data.openAllocations}. Open sends {overview.data.data.openFulfillments}. Amount due to SA Reseller {formatPence(overview.data.data.amountDueMinor)}.
        </p>
      ) : null}
      <form className="mt-8 grid gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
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
    </section>
  );
}
