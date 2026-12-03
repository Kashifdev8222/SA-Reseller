import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';

type Warehouse = { id: string; name: string; code: string; isDefault: boolean };
type VariantChoice = { id: string; sku: string; productName: string };
type Balance = {
  id: string;
  variantId: string | null;
  sku: string;
  productName: string;
  warehouseName: string;
  onHand: number;
  reserved: number;
  paymentHold: number;
  allocated: number;
  available: number;
};

const links = [
  { to: '/admin', label: 'Resellers', end: true },
  { to: '/admin/catalog', label: 'Catalog' },
  { to: '/admin/stock', label: 'Stock' },
];

export function AdminStockPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const canRead = me.data?.data.permissions.includes('inventory.read') ?? false;
  const canWrite = me.data?.data.permissions.includes('inventory.write') ?? false;
  const warehouses = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiFetch<{ data: Warehouse[] }>('/admin/warehouses'),
    enabled: canRead,
  });
  const variants = useQuery({
    queryKey: ['variants'],
    queryFn: () => apiFetch<{ data: VariantChoice[] }>('/admin/variants'),
    enabled: canRead,
  });
  const balances = useQuery({
    queryKey: ['balances'],
    queryFn: () => apiFetch<{ data: Balance[] }>('/inventory/balances'),
    enabled: canRead,
  });
  const [warehouseId, setWarehouseId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');

  const chosenWarehouse = warehouseId || warehouses.data?.data.find((row) => row.isDefault)?.id || warehouses.data?.data[0]?.id || '';

  const receive = useMutation({
    mutationFn: () =>
      apiFetch('/inventory/receipts', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ warehouseId: chosenWarehouse, variantId, quantity }),
      }),
    onSuccess: () => {
      setMessage('Stock received. Available quantity is on hand, minus reservations, payment holds, and allocations.');
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['variants'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-6xl px-4 py-16">Loading…</section>;
  if (!canRead) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Stock is closed</h1>
      </section>
    );
  }

  const variantChoices = variants.data?.data ?? [];

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Warehouse</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Stock</h1>
      {me.data?.data.permissions.includes('admin.access') ? <DeskNav links={links} /> : null}
      {canWrite ? (
        <form
          className="mt-8 grid gap-3 rounded-3xl border border-line bg-white/70 p-5 md:grid-cols-[1fr_1fr_8rem_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage('');
            receive.mutate();
          }}
        >
          <label className="text-sm">
            Warehouse
            <select className="field mt-1" value={chosenWarehouse} onChange={(event) => setWarehouseId(event.target.value)}>
              {(warehouses.data?.data ?? []).map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Variant
            <select className="field mt-1" value={variantId} onChange={(event) => setVariantId(event.target.value)} required>
              <option value="">Choose</option>
              {variantChoices.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.productName} · {row.sku}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Quantity
            <input className="field mt-1" type="number" min={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
          </label>
          <button className="btn self-end" type="submit" disabled={receive.isPending || !variantId}>
            {receive.isPending ? 'Receiving…' : 'Receive'}
          </button>
          {receive.isError ? (
            <p className="text-sm text-clay md:col-span-4">{receive.error instanceof ApiError ? receive.error.message : 'Receipt failed'}</p>
          ) : null}
          {message ? <p className="text-sm text-pine md:col-span-4">{message}</p> : null}
          {variantChoices.length === 0 ? <p className="text-sm text-ink/70 md:col-span-4">Add a product before receiving stock.</p> : null}
        </form>
      ) : null}
      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink/60">
              <th className="py-2">Product</th>
              <th>Warehouse</th>
              <th>On hand</th>
              <th>Reserved</th>
              <th>Hold</th>
              <th>Allocated</th>
              <th>Available</th>
            </tr>
          </thead>
          <tbody>
            {(balances.data?.data ?? []).map((row) => (
              <tr key={row.id} className="border-b border-line">
                <td className="py-3">
                  <div>{row.productName}</div>
                  <div className="text-ink/50">{row.sku}</div>
                </td>
                <td>{row.warehouseName}</td>
                <td>{row.onHand}</td>
                <td>{row.reserved}</td>
                <td>{row.paymentHold}</td>
                <td>{row.allocated}</td>
                <td>{row.available}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {balances.data?.data.length === 0 ? <p className="mt-4 text-ink/70">No stock rows yet.</p> : null}
      </div>
    </section>
  );
}
