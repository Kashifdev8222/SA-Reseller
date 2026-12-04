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
  description: string;
  status: string;
  brandName: string | null;
  categoryId: string | null;
  brandId: string | null;
  variantId: string | null;
  wholesaleFromMinor?: number | null;
  suggestedRetailMinor: number | null;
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
  const [editing, setEditing] = useState<Card | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editRetail, setEditRetail] = useState('');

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

  const saveEdit = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('Choose a product');
      const wholesalePriceMinor = editPrice.trim() ? poundsToPence(editPrice) : undefined;
      const suggestedRetailMinor = editRetail.trim() ? poundsToPence(editRetail) : undefined;
      if (editPrice.trim() && wholesalePriceMinor === null) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Enter the wholesale price in pounds, such as 12.50.');
      }
      if (editRetail.trim() && suggestedRetailMinor === null) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Enter the suggested retail price in pounds, such as 24.00.');
      }
      return apiFetch(`/admin/products/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name,
          description: editing.description,
          categoryId: editing.categoryId,
          brandId: editing.brandId,
          status: editing.status,
          variantId: editing.variantId,
          ...(wholesalePriceMinor !== undefined ? { wholesalePriceMinor } : {}),
          ...(suggestedRetailMinor !== undefined ? { suggestedRetailMinor } : {}),
        }),
      });
    },
    onSuccess: () => {
      setMessage('Product updated.');
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!editing) throw new Error('Choose a product');
      const dataBase64 = await fileToBase64(file);
      const contentType = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';
      return apiFetch(`/admin/products/${editing.id}/images`, {
        method: 'POST',
        body: JSON.stringify({ contentType, dataBase64, alt: editing.name }),
      });
    },
    onSuccess: () => {
      setMessage('Photo replaced.');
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
            <article key={product.id} className="rounded-2xl border border-line bg-white px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs tracking-widest text-ink/50 uppercase">{product.brandName}</p>
                  <Link to={`/catalog/product/${product.slug}`} className="text-2xl">
                    {product.name}
                  </Link>
                </div>
                <span className="text-sm capitalize text-ink/60">{product.status}</span>
              </div>
              <p className="mt-2 text-sm text-ink/70">
                {product.wholesaleFromMinor == null ? 'No price' : formatPence(product.wholesaleFromMinor)}
                {' · '}
                {product.availableQuantity ?? 0} available
                {product.inStock ? '' : ' · out of stock'}
              </p>
              <button
                type="button"
                className="btn btn-ghost mt-3 px-3 py-1 text-sm"
                onClick={() => {
                  setEditing(product);
                  setEditPrice(product.wholesaleFromMinor == null ? '' : (product.wholesaleFromMinor / 100).toFixed(2));
                  setEditRetail(product.suggestedRetailMinor == null ? '' : (product.suggestedRetailMinor / 100).toFixed(2));
                }}
              >
                Edit
              </button>
            </article>
          ))}
          {editing ? (
            <form
              className="space-y-3 rounded-2xl border border-line bg-mist p-4"
              onSubmit={(event) => {
                event.preventDefault();
                saveEdit.mutate();
              }}
            >
              <h2 className="text-2xl">Edit {editing.name}</h2>
              <label className="block text-sm">
                Name
                <input className="field mt-1" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
              </label>
              <label className="block text-sm">
                Description
                <textarea className="field mt-1" rows={3} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
              </label>
              <label className="block text-sm">
                Status
                <select className="field mt-1" value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value })}>
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  Wholesale £
                  <input className="field mt-1" value={editPrice} onChange={(event) => setEditPrice(event.target.value)} />
                </label>
                <label className="text-sm">
                  Suggested retail £
                  <input className="field mt-1" value={editRetail} onChange={(event) => setEditRetail(event.target.value)} />
                </label>
              </div>
              <label className="block text-sm">
                Replace photo
                <input
                  className="mt-1 block text-sm"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) upload.mutate(file);
                  }}
                />
              </label>
              {saveEdit.isError || upload.isError ? (
                <p className="text-sm text-clay">
                  {(saveEdit.error ?? upload.error) instanceof ApiError
                    ? ((saveEdit.error ?? upload.error) as ApiError).message
                    : 'Save failed'}
                </p>
              ) : null}
              <button className="btn" type="submit" disabled={saveEdit.isPending}>
                {saveEdit.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          ) : null}
          {catalog.data?.data.length === 0 ? <p className="text-ink/70">No products yet.</p> : null}
        </div>
      </div>
    </section>
  );
}

export { adminLinks };

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? '');
      resolve(value.slice(value.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
