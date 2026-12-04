import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { adminDeskLinks, DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';
import { signedPoundsToPence } from '../lib/money';

export function AdminAdjustmentsPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const allowed = me.data?.data.permissions.includes('payment.refund') ?? false;
  const [link, setLink] = useState<'purchase' | 'fulfillment'>('purchase');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');

  const save = useMutation({
    mutationFn: () => {
      const amountMinor = signedPoundsToPence(amount);
      if (amountMinor === null || amountMinor === 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Enter an amount in pounds other than zero. Use a minus to reduce what is owed.');
      }
      return apiFetch<{ data: { amountMinor: number } }>('/admin/adjustments', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          purchaseId: link === 'purchase' ? reference : undefined,
          fulfillmentRequestId: link === 'fulfillment' ? reference : undefined,
          amountMinor,
          reason,
        }),
      });
    },
    onSuccess: (result) => {
      setMessage(`Adjustment saved for ${formatPence(result.data.amountMinor)}. It does not confirm a payment.`);
      setAmount('');
      setReason('');
      setReference('');
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-3xl px-4 py-16">Loading…</section>;
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Adjustments are closed</h1>
        <p className="mt-4 text-ink/75">This account cannot record an adjustment.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Adjustments</h1>
      <DeskNav links={adminDeskLinks} />
      <p className="mt-6 leading-relaxed text-ink/75">
        A positive amount increases what the reseller owes. A negative amount reduces it. This is not a packing charge, and it does not mark a purchase paid.
      </p>
      <form
        className="mt-8 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setMessage('');
          save.mutate();
        }}
      >
        <label className="text-sm">
          Linked to
          <select className="field mt-1" value={link} onChange={(event) => setLink(event.target.value as 'purchase' | 'fulfillment')}>
            <option value="purchase">Purchase</option>
            <option value="fulfillment">Fulfillment request</option>
          </select>
        </label>
        <label className="text-sm">
          Record id
          <input className="field mt-1" value={reference} onChange={(event) => setReference(event.target.value)} />
        </label>
        <label className="text-sm">
          Amount in pounds
          <input className="field mt-1" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="-5.00" />
        </label>
        <label className="text-sm">
          Reason
          <textarea className="field mt-1" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        {save.isError ? (
          <p className="text-sm text-clay">{save.error instanceof ApiError ? save.error.message : 'The adjustment could not be saved.'}</p>
        ) : null}
        {message ? <p className="text-sm text-pine">{message}</p> : null}
        <button className="btn w-fit" type="submit" disabled={save.isPending || reference.trim() === '' || reason.trim() === ''}>
          {save.isPending ? 'Saving…' : 'Save adjustment'}
        </button>
      </form>
    </section>
  );
}
