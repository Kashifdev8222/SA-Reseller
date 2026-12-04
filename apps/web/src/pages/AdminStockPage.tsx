import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminDeskLinks, DeskNav } from '../components/DeskNav';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';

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

export function AdminStockPage() {
  const queryClient = useQueryClient();
  const me = useAccount();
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
  const movements = useQuery({
    queryKey: ['movements'],
    queryFn: () =>
      apiFetch<{
        data: { id: string; type: string; onHandDelta: number; reservedDelta: number; reason: string | null; createdAt: string; productName: string; sku: string }[];
      }>('/inventory/movements'),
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
  const [adjustDelta, setAdjustDelta] = useState(-1);
  const [adjustReason, setAdjustReason] = useState('');
  const [warehouseForm, setWarehouseForm] = useState({ code: '', name: '', city: 'London' });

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
      queryClient.invalidateQueries({ queryKey: ['movements'] });
    },
  });

  const adjust = useMutation({
    mutationFn: () =>
      apiFetch('/inventory/adjustments', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          warehouseId: chosenWarehouse,
          variantId,
          quantityDelta: adjustDelta,
          reason: adjustReason,
        }),
      }),
    onSuccess: () => {
      setMessage('Stock corrected. The ledger has the reason.');
      setAdjustReason('');
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      queryClient.invalidateQueries({ queryKey: ['movements'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  const addWarehouse = useMutation({
    mutationFn: () =>
      apiFetch('/admin/warehouses', {
        method: 'POST',
        body: JSON.stringify({ code: warehouseForm.code, name: warehouseForm.name, city: warehouseForm.city, isDefault: false }),
      }),
    onSuccess: () => {
      setWarehouseForm({ code: '', name: '', city: 'London' });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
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
      {me.data?.data.permissions.includes('admin.access') ? <DeskNav links={adminDeskLinks} /> : null}
      {me.data?.data.permissions.includes('fulfillment.transition') ? (
        <div className="mt-4 flex gap-2">
          <Link to="/warehouse/queue" className="btn btn-ghost">
            Queue
          </Link>
          <Link to="/warehouse/reports" className="btn btn-ghost">
            Report
          </Link>
          <Link to="/warehouse/tracking" className="btn btn-ghost">
            Tracking
          </Link>
        </div>
      ) : null}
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
      {canWrite ? (
        <form
          className="mt-4 grid gap-3 rounded-3xl border border-line bg-white p-5 md:grid-cols-[8rem_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage('');
            adjust.mutate();
          }}
        >
          <label className="text-sm">
            Correct by
            <input className="field mt-1" type="number" value={adjustDelta} onChange={(event) => setAdjustDelta(Number(event.target.value))} required />
          </label>
          <label className="text-sm">
            Reason
            <input className="field mt-1" value={adjustReason} onChange={(event) => setAdjustReason(event.target.value)} required />
          </label>
          <button className="btn btn-ghost self-end" type="submit" disabled={adjust.isPending || !variantId || !adjustReason.trim()}>
            {adjust.isPending ? 'Saving…' : 'Adjust stock'}
          </button>
          {adjust.isError ? (
            <p className="text-sm text-clay md:col-span-3">{adjust.error instanceof ApiError ? adjust.error.message : 'Adjustment failed'}</p>
          ) : null}
        </form>
      ) : null}
      {me.data?.data.permissions.includes('settings.manage') ? (
        <form
          className="mt-4 grid gap-3 md:grid-cols-[8rem_1fr_8rem_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            addWarehouse.mutate();
          }}
        >
          <input className="field" placeholder="Code" value={warehouseForm.code} onChange={(event) => setWarehouseForm({ ...warehouseForm, code: event.target.value })} required />
          <input className="field" placeholder="Warehouse name" value={warehouseForm.name} onChange={(event) => setWarehouseForm({ ...warehouseForm, name: event.target.value })} required />
          <input className="field" placeholder="City" value={warehouseForm.city} onChange={(event) => setWarehouseForm({ ...warehouseForm, city: event.target.value })} />
          <button className="btn btn-ghost" type="submit">Add warehouse</button>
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
      <h2 className="mt-10 text-2xl">Ledger</h2>
      <div className="mt-3 space-y-2 text-sm">
        {(movements.data?.data ?? []).map((row) => (
          <p key={row.id} className="border-b border-line py-2">
            {row.productName || row.sku} · {row.type.replaceAll('_', ' ')} · on hand {row.onHandDelta > 0 ? `+${row.onHandDelta}` : row.onHandDelta}
            {row.reason ? ` · ${row.reason}` : ''}
          </p>
        ))}
        {movements.data?.data.length === 0 ? <p className="text-ink/70">No stock movements yet.</p> : null}
      </div>
    </section>
  );
}
