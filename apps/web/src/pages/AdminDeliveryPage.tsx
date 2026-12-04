import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { adminDeskLinks, DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';
import { poundsToPence } from '../lib/money';

type Method = { id: string; name: string; code: string; isActive: boolean };
type Zone = { id: string; name: string; regions: { countryCode: string }[] };
type Rule = {
  id: string;
  name: string;
  chargeType: string;
  amountMinor: number;
  calculation: string;
  effectiveTo: string | null;
  shippingMethodId: string | null;
};

function codeFrom(name: string) {
  const code = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return code || 'delivery';
}

export function AdminDeliveryPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const permissions = me.data?.data.permissions ?? [];
  const canShip = permissions.includes('shipping.manage');
  const canPrice = permissions.includes('pricing.manage');
  const methods = useQuery({
    queryKey: ['admin-methods'],
    queryFn: () => apiFetch<{ data: Method[] }>('/admin/shipping-methods'),
    enabled: canShip,
  });
  const rules = useQuery({
    queryKey: ['admin-rules'],
    queryFn: () => apiFetch<{ data: Rule[] }>('/admin/charge-rules'),
    enabled: canPrice,
  });

  const [methodName, setMethodName] = useState('');
  const [priceName, setPriceName] = useState('');
  const [priceKind, setPriceKind] = useState<'delivery' | 'failed_delivery'>('delivery');
  const [amount, setAmount] = useState('');
  const [methodId, setMethodId] = useState('');
  const [ukOnly, setUkOnly] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const saveMethod = useMutation({
    mutationFn: () =>
      apiFetch('/admin/shipping-methods', {
        method: 'POST',
        body: JSON.stringify({ name: methodName, code: codeFrom(methodName), isActive: true }),
      }),
    onSuccess: () => {
      setMethodName('');
      setMessage('Delivery method saved.');
      setError('');
      queryClient.invalidateQueries({ queryKey: ['admin-methods'] });
      queryClient.invalidateQueries({ queryKey: ['shipping-methods'] });
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'The method could not be saved.'),
  });

  const savePrice = useMutation({
    mutationFn: async () => {
      const amountMinor = poundsToPence(amount);
      if (amountMinor === null) throw new ApiError(400, 'VALIDATION_ERROR', 'Enter a price in pounds. Use 0 if delivery is free.');
      let zoneId: string | null = null;
      if (ukOnly) {
        const zoneList = await apiFetch<{ data: Zone[] }>('/admin/shipping-zones');
        const existing = zoneList.data.find((zone) => zone.regions.some((region) => region.countryCode === 'GB'));
        if (existing) {
          zoneId = existing.id;
        } else {
          const created = await apiFetch<{ data: Zone }>('/admin/shipping-zones', {
            method: 'POST',
            body: JSON.stringify({ name: 'United Kingdom', countryCode: 'GB' }),
          });
          zoneId = created.data.id;
        }
      }
      const definition = await apiFetch<{ data: { id: string } }>('/admin/charge-definitions', {
        method: 'POST',
        body: JSON.stringify({
          name: priceName,
          code: `${codeFrom(priceName)}-${Date.now().toString(36)}`,
          chargeType: priceKind,
          isActive: true,
        }),
      });
      await apiFetch('/admin/charge-rules', {
        method: 'POST',
        body: JSON.stringify({
          chargeDefinitionId: definition.data.id,
          amountMinor,
          calculation: 'flat',
          priority: 0,
          shippingMethodId: methodId || null,
          shippingZoneId: zoneId,
        }),
      });
    },
    onSuccess: () => {
      setPriceName('');
      setAmount('');
      setMessage(priceKind === 'delivery' ? 'Delivery price saved.' : 'Failed-delivery price saved. Nobody is charged until a delivery fails.');
      setError('');
      queryClient.invalidateQueries({ queryKey: ['admin-rules'] });
      queryClient.invalidateQueries({ queryKey: ['admin-zones'] });
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'The price could not be saved.'),
  });

  const endRule = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/admin/charge-rules/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ effectiveTo: new Date().toISOString() }),
      }),
    onSuccess: () => {
      setMessage('That price has ended. It will not be used on a new request.');
      queryClient.invalidateQueries({ queryKey: ['admin-rules'] });
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'The price could not be ended.'),
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!permissions.includes('admin.access')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Delivery is closed</h1>
        <p className="mt-4 text-ink/75">This account does not have admin access.</p>
      </section>
    );
  }

  const methodNameById = new Map((methods.data?.data ?? []).map((method) => [method.id, method.name]));

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Delivery prices</h1>
      <DeskNav links={adminDeskLinks} />
      <p className="mt-6 max-w-2xl leading-relaxed text-ink/75">
        Nothing is charged until you save a price here. Enter 0 if delivery is free. If you save no price, a fulfillment request cannot be confirmed. Packing is not a price.
      </p>
      {message ? <p className="mt-4 text-sm text-pine">{message}</p> : null}
      {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}

      {canShip ? (
        <form
          className="mt-8 grid gap-3 rounded-3xl border border-line bg-white p-5"
          onSubmit={(event) => {
            event.preventDefault();
            saveMethod.mutate();
          }}
        >
          <h2 className="text-2xl">Delivery method</h2>
          <label className="text-sm">
            Name
            <input className="field mt-1" value={methodName} onChange={(event) => setMethodName(event.target.value)} placeholder="Tracked" />
          </label>
          <button className="btn w-fit" type="submit" disabled={saveMethod.isPending || methodName.trim() === ''}>
            {saveMethod.isPending ? 'Saving…' : 'Save method'}
          </button>
          <ul className="text-sm text-ink/70">
            {(methods.data?.data ?? []).map((method) => (
              <li key={method.id}>{method.name}</li>
            ))}
            {methods.data?.data.length === 0 ? <li>No delivery method yet.</li> : null}
          </ul>
        </form>
      ) : null}

      {canPrice ? (
        <form
          className="mt-6 grid gap-3 rounded-3xl border border-line bg-white p-5"
          onSubmit={(event) => {
            event.preventDefault();
            savePrice.mutate();
          }}
        >
          <h2 className="text-2xl">Price</h2>
          <label className="text-sm">
            Name
            <input className="field mt-1" value={priceName} onChange={(event) => setPriceName(event.target.value)} placeholder="UK tracked" />
          </label>
          <label className="text-sm">
            Used for
            <select className="field mt-1" value={priceKind} onChange={(event) => setPriceKind(event.target.value as 'delivery' | 'failed_delivery')}>
              <option value="delivery">Delivery</option>
              <option value="failed_delivery">Failed delivery</option>
            </select>
          </label>
          <label className="text-sm">
            Amount in pounds
            <input className="field mt-1" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" />
          </label>
          <label className="text-sm">
            Method
            <select className="field mt-1" value={methodId} onChange={(event) => setMethodId(event.target.value)}>
              <option value="">Any method</option>
              {(methods.data?.data ?? []).map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={ukOnly} onChange={(event) => setUkOnly(event.target.checked)} />
            United Kingdom only
          </label>
          <p className="text-sm text-ink/65">
            {priceKind === 'failed_delivery'
              ? 'Saving this does not charge anyone. It is used only if a delivery later fails.'
              : 'A fulfillment request shows this amount before it is confirmed. The wholesale payment does not pay it.'}
          </p>
          <button className="btn w-fit" type="submit" disabled={savePrice.isPending || priceName.trim() === '' || amount.trim() === ''}>
            {savePrice.isPending ? 'Saving…' : 'Save price'}
          </button>
        </form>
      ) : null}

      <h2 className="mt-10 text-3xl">Saved prices</h2>
      <div className="mt-4 space-y-3">
        {(rules.data?.data ?? []).map((rule) => (
          <article key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
            <div>
              <p className="text-xl">{rule.name}</p>
              <p className="text-sm text-ink/65">
                {rule.chargeType === 'failed_delivery' ? 'Failed delivery' : 'Delivery'} · {formatPence(rule.amountMinor)} ·{' '}
                {rule.shippingMethodId ? methodNameById.get(rule.shippingMethodId) ?? 'One method' : 'Any method'}
                {rule.effectiveTo ? ' · ended' : ''}
              </p>
            </div>
            {rule.effectiveTo ? null : (
              <button className="btn btn-ghost px-4 py-2 text-sm" type="button" onClick={() => endRule.mutate(rule.id)}>
                End price
              </button>
            )}
          </article>
        ))}
        {rules.data?.data.length === 0 ? <p className="text-ink/70">No price has been saved.</p> : null}
      </div>
    </section>
  );
}
