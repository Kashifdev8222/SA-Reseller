import { formatPence } from '@sa/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DeskNav, resellerDeskLinks } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type Payment = { id: string; amountMinor: number; status: string; createdAt: string };
type Invoice = { id: string; number: string; status: string; grossMinor: number; vatMinor: number; issuedAt: string };
type Transaction = { id: string; entryType: string; amountMinor: number; balanceAfterMinor: number; occurredAt: string };

function when(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function StatementPage() {
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const canRead = me.data?.data.permissions.includes('payment.read') ?? false;
  const payments = useQuery({
    queryKey: ['payments'],
    queryFn: () => apiFetch<{ data: Payment[] }>('/payments'),
    enabled: canRead,
  });
  const invoices = useQuery({
    queryKey: ['invoices'],
    queryFn: () => apiFetch<{ data: Invoice[] }>('/invoices'),
    enabled: me.data?.data.permissions.includes('invoice.read') ?? false,
  });
  const transactions = useQuery({
    queryKey: ['transactions'],
    queryFn: () => apiFetch<{ data: Transaction[] }>('/transactions'),
    enabled: canRead,
  });

  if (me.isLoading) return <section className="mx-auto max-w-5xl px-4 py-16">Loading…</section>;
  if (!canRead) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Statement is closed</h1>
        <p className="mt-4 text-ink/75">This account cannot read payments.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Reseller</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Statement</h1>
      <DeskNav links={resellerDeskLinks} />
      <p className="mt-6 max-w-2xl leading-relaxed text-ink/75">
        This is what you owe SA Reseller. Your customer’s payment is not recorded here. Wholesale payment is Stripe. A delivery charge is separate and is not part of that payment.
      </p>
      {payments.isError ? (
        <p className="mt-4 text-sm text-clay">{payments.error instanceof ApiError ? payments.error.message : 'Payments could not be loaded.'}</p>
      ) : null}

      <h2 className="mt-10 text-3xl">Invoices</h2>
      <div className="mt-4 space-y-3">
        {(invoices.data?.data ?? []).map((row) => (
          <article key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
            <p className="text-xl">{row.number}</p>
            <p className="text-sm text-ink/65">
              {formatPence(row.grossMinor)} · VAT {formatPence(row.vatMinor)} · {row.status} · {when(row.issuedAt)}
            </p>
          </article>
        ))}
        {invoices.data?.data.length === 0 ? <p className="text-ink/70">No invoices yet. The legal invoice footer has not been supplied.</p> : null}
      </div>

      <h2 className="mt-10 text-3xl">Payments</h2>
      <div className="mt-4 space-y-3">
        {(payments.data?.data ?? []).map((row) => (
          <article key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
            <p className="text-xl">{formatPence(row.amountMinor)}</p>
            <p className="text-sm text-ink/65">
              {row.status.replaceAll('_', ' ')} · {when(row.createdAt)}
            </p>
          </article>
        ))}
        {payments.data?.data.length === 0 ? <p className="text-ink/70">No payments yet.</p> : null}
      </div>

      <h2 className="mt-10 text-3xl">Ledger</h2>
      <div className="mt-4 space-y-3">
        {(transactions.data?.data ?? []).map((row) => (
          <article key={row.id} className="rounded-2xl border border-line bg-white px-4 py-3">
            <p className="text-xl">{row.entryType}</p>
            <p className="text-sm text-ink/65">
              {formatPence(row.amountMinor)} · balance {formatPence(row.balanceAfterMinor)} · {when(row.occurredAt)}
            </p>
          </article>
        ))}
        {transactions.data?.data.length === 0 ? <p className="text-ink/70">No ledger entries yet.</p> : null}
      </div>
      <Link to="/catalog" className="btn mt-8">
        Back to the catalog
      </Link>
    </section>
  );
}
