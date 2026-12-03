import { useQuery } from '@tanstack/react-query';
import { fetchMe } from '../lib/api';

export function WarehouseDeskPage() {
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  if (me.isLoading) return <section className="mx-auto max-w-3xl px-4 py-16">Loading the warehouse desk…</section>;
  if (!me.data?.data.permissions.includes('warehouse.access')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Warehouse is closed</h1>
        <p className="mt-4 text-ink/75">This account does not have warehouse access.</p>
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Warehouse</p>
      <h1 className="mt-2 text-4xl text-pine-deep">The picking queue is empty.</h1>
      <p className="mt-4 leading-relaxed text-ink/75">
        Fulfillment work will appear here. Wholesale prices and payment status stay off this desk.
      </p>
    </section>
  );
}
