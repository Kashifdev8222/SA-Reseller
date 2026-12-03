import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DeskNav } from '../components/DeskNav';
import { ApiError, apiFetch, fetchMe } from '../lib/api';
import { poundsToPence } from '../lib/money';

type Named = { id: string; name: string; slug: string };
type Card = {
  id: string;
  name: string;
  slug: string;
  status: string;
  brandName: string | null;
  wholesaleFromMinor?: number | null;
  availableQuantity?: number;
  inStock: boolean;
};

const adminLinks = [
  { to: '/admin', label: 'Resellers', end: true },
  { to: '/admin/catalog', label: 'Catalog' },
  { to: '/admin/stock', label: 'Stock' },
];

export function AdminCatalogPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => apiFetch<{ data: Named[] }>('/catalog/categories') });
  const brands = useQuery({ queryKey: ['brands'], queryFn: () => apiFetch<{ data: Named[] }>('/catalog/brands') });
  const catalog = useQuery({
    queryKey: ['admin-catalog'],
    queryFn: () => apiFetch<{ data: Card[] }>('/admin/catalog'),
    enabled: me.data?.data.permissions.includes('catalog.write') ?? false,
  });
  const [form, setForm] = useState({
    name: '',
    description: '',
    categoryId: '',
    brandId: '',
    sku: '',
    wholesale: '',
    retail: '',
  });
  const [message, setMessage] = useState('');

  const create = useMutation({
    mutationFn: () => {
      const wholesalePriceMinor = poundsToPence(form.wholesale);
      const suggested = form.retail.trim() ? poundsToPence(form.retail) : null;
      if (wholesalePriceMinor === null || (form.retail.trim() && suggested === null)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Enter prices in pounds, such as 12.50.');
      }
      return apiFetch('/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          categoryId: form.categoryId || null,
          brandId: form.brandId || null,
          sku: form.sku,
          wholesalePriceMinor,
          suggestedRetailMinor: suggested,
          status: 'active',
        }),
      });
    },
    onSuccess: () => {
      setMessage('Product published. Receive stock on the Stock page before it can be reserved.');
      setForm({ name: '', description: '', categoryId: '', brandId: '', sku: '', wholesale: '', retail: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  if (me.isLoading) return <section className="mx-auto max-w-6xl px-4 py-16">Loading…</section>;
  if (!me.data?.data.permissions.includes('catalog.write')) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Catalog is closed</h1>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-5xl text-pine-deep">Catalog</h1>
      <DeskNav links={adminLinks} />
      <div className="mt-8 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <form
          className="space-y-3 rounded-3xl border border-line bg-white/70 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            setMessage('');
            create.mutate();
          }}
        >
          <h2 className="text-2xl">Add a product</h2>
          <label className="block text-sm">
            Name
            <input className="field mt-1" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="block text-sm">
            Description
            <textarea className="field mt-1" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </label>
          <label className="block text-sm">
            Category
            <select className="field mt-1" value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
              <option value="">None</option>
              {(categories.data?.data ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Brand
            <select className="field mt-1" value={form.brandId} onChange={(event) => setForm({ ...form, brandId: event.target.value })}>
              <option value="">None</option>
              {(brands.data?.data ?? []).map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            SKU
            <input className="field mt-1" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} required />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              Wholesale £
              <input className="field mt-1" inputMode="decimal" value={form.wholesale} onChange={(event) => setForm({ ...form, wholesale: event.target.value })} required />
            </label>
            <label className="block text-sm">
              Suggested retail £
              <input className="field mt-1" inputMode="decimal" value={form.retail} onChange={(event) => setForm({ ...form, retail: event.target.value })} />
            </label>
          </div>
          {create.isError ? <p className="text-sm text-clay">{create.error instanceof ApiError ? create.error.message : 'Save failed'}</p> : null}
          {message ? <p className="text-sm text-pine">{message}</p> : null}
          <button className="btn" type="submit" disabled={create.isPending}>
            {create.isPending ? 'Saving…' : 'Publish product'}
          </button>
        </form>
        <div className="space-y-3">
          {(catalog.data?.data ?? []).map((product) => (
            <Link key={product.id} to={`/catalog/product/${product.slug}`} className="block rounded-2xl border border-line bg-white/50 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs tracking-widest text-ink/50 uppercase">{product.brandName}</p>
                  <h2 className="text-2xl">{product.name}</h2>
                </div>
                <span className="text-sm capitalize text-ink/60">{product.status}</span>
              </div>
              <p className="mt-2 text-sm text-ink/70">
                {product.wholesaleFromMinor == null ? 'No price' : formatPence(product.wholesaleFromMinor)}
                {' · '}
                {product.availableQuantity ?? 0} available
                {product.inStock ? '' : ' · out of stock'}
              </p>
            </Link>
          ))}
          {catalog.data?.data.length === 0 ? <p className="text-ink/70">No products yet.</p> : null}
        </div>
      </div>
    </section>
  );
}

export { adminLinks };
