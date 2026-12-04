import { addressSchema, formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeskNav, resellerDeskLinks } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type Allocation = {
  id: string;
  productName: string;
  sku: string;
  quantityRemaining: number;
  variantId: string;
  warehouseId: string;
};

type Method = { id: string; code: string; name: string };

type Address = {
  id: string;
  label: string;
  recipientName: string;
  line1: string;
  city: string;
  postalCode: string;
  countryCode: string;
};

type Quote = {
  grossTotalMinor: number;
  netTotalMinor: number;
  vatTotalMinor: number;
  lines: { description: string; grossMinor: number }[];
};

type FulfillmentRequest = {
  id: string;
  resellerOrderReference: string;
  destinationType: string;
  status: string;
  deliveryGrossMinor: number | null;
  deliveryPaymentStatus: string;
  deliveryCollectionTiming: string | null;
  trackingNumber: string | null;
  recipientName: string;
  city: string;
  createdAt: string;
};

const emptyRecipient = {
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  postalCode: '',
  countryCode: 'GB',
  deliveryInstructions: '',
};

export function FulfillmentPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const active = me.data?.data.reseller?.status === 'active';
  const allocations = useQuery({
    queryKey: ['allocations'],
    queryFn: () => apiFetch<{ data: Allocation[] }>('/allocations'),
    enabled: active,
  });
  const methods = useQuery({
    queryKey: ['shipping-methods'],
    queryFn: () => apiFetch<{ data: Method[] }>('/shipping/methods'),
    enabled: Boolean(me.data),
  });
  const addresses = useQuery({
    queryKey: ['addresses'],
    queryFn: () => apiFetch<{ data: Address[] }>('/me/addresses'),
    enabled: active,
  });
  const requests = useQuery({
    queryKey: ['fulfillment-requests'],
    queryFn: () => apiFetch<{ data: FulfillmentRequest[] }>('/fulfillment-requests'),
    enabled: active,
  });

  const [selected, setSelected] = useState<string[]>([]);
  const [reference, setReference] = useState('');
  const [destination, setDestination] = useState<'end_customer' | 'reseller_address'>('end_customer');
  const [addressId, setAddressId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [instructions, setInstructions] = useState('');
  const [recipient, setRecipient] = useState(emptyRecipient);
  const [quoteKey, setQuoteKey] = useState('');
  const [addressDraft, setAddressDraft] = useState({ recipientName: '', line1: '', city: '', postalCode: '' });

  const ready = (allocations.data?.data ?? []).filter((row) => row.quantityRemaining > 0);
  const chosen = ready.filter((row) => selected.includes(row.id));
  const selectedAddress = (addresses.data?.data ?? []).find((row) => row.id === addressId);
  const postalCode = destination === 'reseller_address' ? selectedAddress?.postalCode ?? '' : recipient.postalCode;
  const countryCode = destination === 'reseller_address' ? selectedAddress?.countryCode ?? 'GB' : recipient.countryCode;
  const currentKey = JSON.stringify({
    selected,
    methodId,
    destination,
    addressId,
    postalCode,
    countryCode,
  });

  const quote = useMutation({
    mutationFn: async () => {
      const key = currentKey;
      const result = await apiFetch<{ data: Quote }>('/pricing/quotes', {
        method: 'POST',
        body: JSON.stringify({
          shippingMethodId: methodId,
          countryCode,
          postalCode,
          lines: chosen.map((row) => ({
            variantId: row.variantId,
            warehouseId: row.warehouseId,
            quantity: row.quantityRemaining,
          })),
        }),
      });
      return { result, key };
    },
    onSuccess: (payload) => setQuoteKey(payload.key),
  });

  const confirm = useMutation({
    mutationFn: () =>
      apiFetch('/fulfillment-requests', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          resellerOrderReference: reference,
          destinationType: destination,
          resellerAddressId: destination === 'reseller_address' ? addressId : undefined,
          shippingMethodId: methodId,
          specialInstructions: instructions || undefined,
          seenGrossMinor: quote.data?.result.data.grossTotalMinor,
          recipient:
            destination === 'end_customer'
              ? {
                  recipientName: recipient.recipientName,
                  phone: recipient.phone || undefined,
                  line1: recipient.line1,
                  line2: recipient.line2 || undefined,
                  city: recipient.city,
                  postalCode: recipient.postalCode,
                  countryCode: recipient.countryCode || 'GB',
                  deliveryInstructions: recipient.deliveryInstructions || undefined,
                }
              : undefined,
          items: chosen.map((row) => ({ allocationId: row.id, quantity: row.quantityRemaining })),
        }),
      }),
    onSuccess: () => {
      setSelected([]);
      setReference('');
      setQuoteKey('');
      quote.reset();
      queryClient.invalidateQueries({ queryKey: ['allocations'] });
      queryClient.invalidateQueries({ queryKey: ['fulfillment-requests'] });
    },
  });

  const saveAddress = useMutation({
    mutationFn: () => {
      const body = addressSchema.parse({
        label: 'Warehouse delivery',
        recipientName: addressDraft.recipientName,
        line1: addressDraft.line1,
        city: addressDraft.city,
        postalCode: addressDraft.postalCode,
        countryCode: 'GB',
        isDefault: true,
      });
      return apiFetch<{ data: Address }>('/me/addresses', { method: 'POST', body: JSON.stringify(body) });
    },
    onSuccess: (result) => {
      setAddressId(result.data.id);
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
    },
  });

  const canQuote = chosen.length > 0 && methodId && postalCode.trim().length > 0;
  const quoted = quote.data?.result.data;
  const quoteStillCurrent = Boolean(quoted) && quoteKey === currentKey;
  const quoteError = quote.error instanceof ApiError ? quote.error.message : quote.isError ? 'The delivery charge could not be calculated.' : '';
  const confirmError = confirm.error instanceof ApiError ? confirm.error.message : confirm.isError ? 'The request could not be saved.' : '';

  const summary = useMemo(() => {
    if (!quoted) return '';
    if (quoted.grossTotalMinor === 0) {
      return 'Delivery is £0.00 because a saved rule says so. A missing rule is not treated as free.';
    }
    return 'This delivery charge is separate from the wholesale payment, and it is not marked paid.';
  }, [quoted]);

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Reseller</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Send paid stock</h1>
      <DeskNav links={resellerDeskLinks} />
      {!active ? (
        <p className="mt-6 max-w-2xl text-ink/75">
          This account is {me.data?.data.reseller?.status ?? 'not a reseller'}. Fulfillment stays closed until an administrator marks it active.
        </p>
      ) : (
        <>
          <p className="mt-6 max-w-2xl leading-relaxed text-ink/75">
            A request can use paid stock only. Purchases stay awaiting payment until online payment is connected, so there may be nothing to send yet. The delivery charge is shown before you confirm, and confirming does not pay it.
          </p>

          <h2 className="mt-10 text-3xl">Paid stock</h2>
          <div className="mt-4 space-y-3">
            {ready.map((row) => (
              <label key={row.id} className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3">
                <input
                  className="mt-1"
                  type="checkbox"
                  checked={selected.includes(row.id)}
                  onChange={(event) => {
                    setSelected((current) =>
                      event.target.checked ? [...current, row.id] : current.filter((id) => id !== row.id),
                    );
                    setQuoteKey('');
                  }}
                />
                <span>
                  <span className="block text-xl">{row.productName}</span>
                  <span className="text-sm text-ink/65">
                    {row.sku} · {row.quantityRemaining} remaining. Partial sending is not open, so the whole remainder goes on the request.
                  </span>
                </span>
              </label>
            ))}
            {allocations.isSuccess && ready.length === 0 ? (
              <p className="text-ink/70">
                There is no paid stock to send. Pay a purchase with Stripe first. A parcel also needs a delivery price saved in Admin.
              </p>
            ) : null}
          </div>

          <form
            className="mt-8 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (quoteStillCurrent) confirm.mutate();
              else if (canQuote) quote.mutate();
            }}
          >
            <label className="text-sm">
              Your order reference
              <input className="field mt-1" value={reference} onChange={(event) => setReference(event.target.value)} />
            </label>
            <fieldset className="grid gap-2">
              <legend className="text-sm">Destination</legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="destination"
                  checked={destination === 'end_customer'}
                  onChange={() => {
                    setDestination('end_customer');
                    setQuoteKey('');
                  }}
                />
                Your customer
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="destination"
                  checked={destination === 'reseller_address'}
                  onChange={() => {
                    setDestination('reseller_address');
                    setQuoteKey('');
                  }}
                />
                Your own address
              </label>
            </fieldset>

            {destination === 'end_customer' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  Recipient name
                  <input
                    className="field mt-1"
                    value={recipient.recipientName}
                    onChange={(event) => {
                      setRecipient({ ...recipient, recipientName: event.target.value });
                      setQuoteKey('');
                    }}
                  />
                </label>
                <label className="text-sm sm:col-span-2">
                  Address
                  <input
                    className="field mt-1"
                    value={recipient.line1}
                    onChange={(event) => setRecipient({ ...recipient, line1: event.target.value })}
                  />
                </label>
                <label className="text-sm">
                  City
                  <input
                    className="field mt-1"
                    value={recipient.city}
                    onChange={(event) => setRecipient({ ...recipient, city: event.target.value })}
                  />
                </label>
                <label className="text-sm">
                  Postal code
                  <input
                    className="field mt-1"
                    value={recipient.postalCode}
                    onChange={(event) => {
                      setRecipient({ ...recipient, postalCode: event.target.value });
                      setQuoteKey('');
                    }}
                  />
                </label>
                <label className="text-sm sm:col-span-2">
                  Phone
                  <input
                    className="field mt-1"
                    value={recipient.phone}
                    onChange={(event) => setRecipient({ ...recipient, phone: event.target.value })}
                  />
                </label>
              </div>
            ) : (
              <div className="grid gap-3">
                {(addresses.data?.data ?? []).map((row) => (
                  <label key={row.id} className="flex items-start gap-2 text-sm">
                    <input
                      type="radio"
                      name="address"
                      checked={addressId === row.id}
                      onChange={() => {
                        setAddressId(row.id);
                        setQuoteKey('');
                      }}
                    />
                    <span>
                      {row.recipientName}, {row.line1}, {row.city} {row.postalCode}
                    </span>
                  </label>
                ))}
                {(addresses.data?.data.length ?? 0) === 0 ? (
                  <div className="grid gap-3 rounded-2xl border border-line bg-white p-4">
                    <p className="text-sm text-ink/70">Save an address before stock can be sent to you.</p>
                    <input
                      className="field"
                      placeholder="Name"
                      value={addressDraft.recipientName}
                      onChange={(event) => setAddressDraft({ ...addressDraft, recipientName: event.target.value })}
                    />
                    <input
                      className="field"
                      placeholder="Address"
                      value={addressDraft.line1}
                      onChange={(event) => setAddressDraft({ ...addressDraft, line1: event.target.value })}
                    />
                    <input
                      className="field"
                      placeholder="City"
                      value={addressDraft.city}
                      onChange={(event) => setAddressDraft({ ...addressDraft, city: event.target.value })}
                    />
                    <input
                      className="field"
                      placeholder="Postal code"
                      value={addressDraft.postalCode}
                      onChange={(event) => setAddressDraft({ ...addressDraft, postalCode: event.target.value })}
                    />
                    {saveAddress.isError ? (
                      <p className="text-sm text-clay">
                        {saveAddress.error instanceof ApiError ? saveAddress.error.message : 'The address could not be saved.'}
                      </p>
                    ) : null}
                    <button className="btn btn-ghost w-fit" type="button" onClick={() => saveAddress.mutate()}>
                      Save address
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            <label className="text-sm">
              Delivery method
              <select
                className="field mt-1"
                value={methodId}
                onChange={(event) => {
                  setMethodId(event.target.value);
                  setQuoteKey('');
                }}
              >
                <option value="">Choose a method</option>
                {(methods.data?.data ?? []).map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.name}
                  </option>
                ))}
              </select>
            </label>
            {(methods.data?.data.length ?? 0) === 0 && methods.isSuccess ? (
              <p className="text-sm text-ink/70">No delivery method is available yet, so a request cannot be confirmed.</p>
            ) : null}
            <label className="text-sm">
              Note for the warehouse
              <textarea className="field mt-1" rows={3} value={instructions} onChange={(event) => setInstructions(event.target.value)} />
            </label>

            {quoteStillCurrent && quoted ? (
              <article className="rounded-2xl border border-line bg-white p-4">
                <p className="text-sm text-ink/55">Delivery charge</p>
                <p className="text-3xl text-pine-deep">{formatPence(quoted.grossTotalMinor)}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink/70">
                  {quoted.lines[0]?.description ? `${quoted.lines[0].description}. ` : ''}
                  {summary} When this charge is collected has not been decided.
                </p>
              </article>
            ) : null}
            {quoteError ? <p className="text-sm text-clay">{quoteError}</p> : null}
            {confirmError ? <p className="text-sm text-clay">{confirmError}</p> : null}
            {confirm.isSuccess ? <p className="text-sm text-pine">Request saved. The delivery charge stays unpaid.</p> : null}

            <div className="flex flex-wrap gap-2">
              <button className="btn" type="submit" disabled={!canQuote || quote.isPending || confirm.isPending}>
                {quote.isPending ? 'Checking…' : confirm.isPending ? 'Saving…' : quoteStillCurrent ? 'Confirm request' : 'See delivery charge'}
              </button>
            </div>
          </form>

          <h2 className="mt-12 text-3xl">Requests</h2>
          <div className="mt-4 space-y-3">
            {(requests.data?.data ?? []).map((row) => (
              <article key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
                <p className="text-xl">{row.resellerOrderReference}</p>
                <p className="text-sm text-ink/65">
                  {row.recipientName}
                  {row.city ? `, ${row.city}` : ''} · {row.status.replaceAll('_', ' ')} ·{' '}
                  {row.deliveryGrossMinor === null ? 'Delivery not quoted' : formatPence(row.deliveryGrossMinor)} ·{' '}
                {row.deliveryPaymentStatus === 'quoted_unpaid' ? 'delivery not paid' : row.deliveryPaymentStatus.replaceAll('_', ' ')}
                {row.trackingNumber ? ` · ${row.trackingNumber}` : ''}
              </p>
              <Link to={`/app/fulfillment/${row.id}/parcel`} className="mt-2 inline-block text-sm text-pine">
                Parcel
              </Link>
            </article>
            ))}
            {requests.data?.data.length === 0 ? <p className="text-ink/70">No fulfillment requests yet.</p> : null}
          </div>
        </>
      )}
      <Link to="/catalog" className="btn mt-8">
        Back to the catalog
      </Link>
    </section>
  );
}
