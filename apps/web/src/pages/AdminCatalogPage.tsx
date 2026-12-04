import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Eye, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DeskFrame } from '../components/DeskFrame';
import { adminDeskLinks } from '../components/DeskNav';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';
import { poundsToPence } from '../lib/money';

type Named = { id: string; name: string; slug: string };
type Card = {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: string;
  brandName: string | null;
  categoryName: string | null;
  imagePath: string | null;
  categoryId: string | null;
  brandId: string | null;
  variantId: string | null;
  wholesaleFromMinor?: number | null;
  suggestedRetailMinor: number | null;
  availableQuantity?: number;
  inStock: boolean;
};

export function AdminCatalogPage() {
  const queryClient = useQueryClient();
  const me = useAccount();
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
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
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
      setShowAdd(false);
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

  const archive = useMutation({
    mutationFn: (product: Card) =>
      apiFetch(`/admin/products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: product.status === 'archived' ? 'active' : 'archived' }),
      }),
    onSuccess: (_data, product) => {
      setMessage(product.status === 'archived' ? 'Product restored to the catalog.' : 'Product removed from sale. Past orders stay on record.');
      queryClient.invalidateQueries({ queryKey: ['admin-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  if (me.isLoading) return <section className="text-sm text-ink/60">Loading products…</section>;
  if (!me.data?.data.permissions.includes('catalog.write')) {
    return (
      <section>
        <h1 className="text-xl">Catalog is closed</h1>
      </section>
    );
  }

  const needle = query.trim().toLowerCase();
  const rows = (catalog.data?.data ?? []).filter((product) => {
    if (!needle) return true;
    return [product.name, product.brandName, product.categoryName].some((value) => (value ?? '').toLowerCase().includes(needle));
  });

  return (
    <DeskFrame links={adminDeskLinks} plain>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl">Products</h1>
          <p className="mt-1 text-sm text-ink/60">Add a product, then record stock before a vendor can reserve it.</p>
        </div>
        <button type="button" className="btn" onClick={() => setShowAdd((open) => !open)}>
          <Plus size={14} />
          {showAdd ? 'Close form' : 'Add product'}
        </button>
      </div>
      <CategoriesPanel />
      {message ? <p className="mt-3 text-sm text-pine">{message}</p> : null}
      {showAdd ? (
        <form
          className="mt-4 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2"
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
          {create.isError ? <p className="text-sm text-clay sm:col-span-2">{create.error instanceof ApiError ? create.error.message : 'Save failed'}</p> : null}
          <div className="sm:col-span-2">
            <button className="btn" type="submit" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Publish product'}
            </button>
          </div>
        </form>
      ) : null}
      <section className="mt-4 overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <input className="field max-w-xs" placeholder="Search products" value={query} onChange={(event) => setQuery(event.target.value)} />
          <p className="text-xs text-ink/50">{rows.length} {rows.length === 1 ? 'product' : 'products'}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="bg-pine text-xs text-white">
                <th className="px-4 py-2.5 font-semibold">Product</th>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold">Wholesale</th>
                <th className="px-4 py-2.5 font-semibold">Retail</th>
                <th className="px-4 py-2.5 font-semibold">Available</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((product) => (
                <tr key={product.id} className="border-b border-line last:border-0 odd:bg-white even:bg-[#f8fafc]">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      {product.imagePath ? (
                        <img src={product.imagePath} alt="" className="h-9 w-9 rounded-md object-cover" />
                      ) : (
                        <span className="grid h-9 w-9 place-items-center rounded-md bg-mist text-xs font-semibold text-ink/40">{product.name.slice(0, 1)}</span>
                      )}
                      <div>
                        <p className="font-semibold">{product.name}</p>
                        <p className="text-xs text-ink/50">{product.brandName || 'No brand'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-ink/70">{product.categoryName || '—'}</td>
                  <td className="px-4 py-2.5">{product.wholesaleFromMinor == null ? '—' : formatPence(product.wholesaleFromMinor)}</td>
                  <td className="px-4 py-2.5">{product.suggestedRetailMinor == null ? '—' : formatPence(product.suggestedRetailMinor)}</td>
                  <td className="px-4 py-2.5">{product.availableQuantity ?? 0}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${product.status === 'active' ? 'bg-emerald-50 text-ok' : product.status === 'draft' ? 'bg-amber-50 text-amber-700' : 'bg-mist text-ink/50'}`}>
                      {product.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <Link to={`/catalog/product/${product.slug}`} className="grid h-8 w-8 place-items-center rounded-md text-ok hover:bg-emerald-50" aria-label={`View ${product.name}`}>
                        <Eye size={15} />
                      </Link>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center rounded-md text-pine hover:bg-[#e8f0fe]"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => {
                          setEditing(product);
                          setEditPrice(product.wholesaleFromMinor == null ? '' : (product.wholesaleFromMinor / 100).toFixed(2));
                          setEditRetail(product.suggestedRetailMinor == null ? '' : (product.suggestedRetailMinor / 100).toFixed(2));
                        }}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center rounded-md text-clay hover:bg-red-50"
                        aria-label={product.status === 'archived' ? `Restore ${product.name}` : `Remove ${product.name}`}
                        onClick={() => {
                          const removing = product.status !== 'archived';
                          const ok = window.confirm(
                            removing
                              ? `Remove ${product.name} from sale? Past orders stay on record.`
                              : `Put ${product.name} back on sale?`,
                          );
                          if (ok) archive.mutate(product);
                        }}
                      >
                        <Archive size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 ? <p className="px-4 py-6 text-sm text-ink/55">No products match.</p> : null}
      </section>
      {editing ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
          <form
            className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl"
            onSubmit={(event) => {
              event.preventDefault();
              saveEdit.mutate();
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg">Edit product</h2>
              <button type="button" className="text-sm font-semibold text-ink/50" onClick={() => setEditing(null)}>
                Close
              </button>
            </div>
            <label className="mt-4 block text-sm">
              Name
              <input className="field mt-1" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
            </label>
            <label className="mt-3 block text-sm">
              Description
              <textarea className="field mt-1" rows={3} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
            </label>
            <label className="mt-3 block text-sm">
              Category
              <select className="field mt-1" value={editing.categoryId ?? ''} onChange={(event) => setEditing({ ...editing, categoryId: event.target.value || null })}>
                <option value="">None</option>
                {(categories.data?.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm">
              Brand
              <select className="field mt-1" value={editing.brandId ?? ''} onChange={(event) => setEditing({ ...editing, brandId: event.target.value || null })}>
                <option value="">None</option>
                {(brands.data?.data ?? []).map((brand) => (
                  <option key={brand.id} value={brand.id}>{brand.name}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm">
              Status
              <select className="field mt-1" value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value })}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-sm">
                Wholesale £
                <input className="field mt-1" value={editPrice} onChange={(event) => setEditPrice(event.target.value)} />
              </label>
              <label className="text-sm">
                Suggested retail £
                <input className="field mt-1" value={editRetail} onChange={(event) => setEditRetail(event.target.value)} />
              </label>
            </div>
            <label className="mt-3 block text-sm">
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
            {saveEdit.isError || upload.isError || archive.isError ? (
              <p className="mt-3 text-sm text-clay">
                {(saveEdit.error ?? upload.error ?? archive.error) instanceof ApiError
                  ? ((saveEdit.error ?? upload.error ?? archive.error) as ApiError).message
                  : 'Save failed'}
              </p>
            ) : null}
            <button className="btn mt-4" type="submit" disabled={saveEdit.isPending}>
              {saveEdit.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </div>
      ) : null}
    </DeskFrame>
  );
}

function CategoriesPanel() {
  const queryClient = useQueryClient();
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: { id: string; name: string; slug: string }[] }>('/catalog/categories'),
  });
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const create = useMutation({
    mutationFn: () => apiFetch('/admin/categories', { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: () => {
      setName('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
  const save = useMutation({
    mutationFn: () => apiFetch(`/admin/categories/${editingId}`, { method: 'PATCH', body: JSON.stringify({ name: editName }) }),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  return (
    <section className="mt-4 rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base">Categories</h2>
          <p className="mt-1 text-sm text-ink/55">These names appear in the Products menu on the shop.</p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) create.mutate();
          }}
        >
          <input className="field w-48" placeholder="New category" value={name} onChange={(event) => setName(event.target.value)} />
          <button className="btn" type="submit" disabled={create.isPending}>
            Add
          </button>
        </form>
      </div>
      {create.isError ? <p className="mt-2 text-sm text-clay">{create.error instanceof ApiError ? create.error.message : 'The category could not be saved.'}</p> : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {(categories.data?.data ?? []).map((category) => (
          <div key={category.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
            {editingId === category.id ? (
              <form
                className="flex min-w-0 flex-1 gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  save.mutate();
                }}
              >
                <input className="field" value={editName} onChange={(event) => setEditName(event.target.value)} />
                <button className="btn" type="submit" disabled={save.isPending}>
                  Save
                </button>
              </form>
            ) : (
              <>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{category.name}</p>
                <button
                  type="button"
                  className="text-sm font-semibold text-pine"
                  onClick={() => {
                    setEditingId(category.id);
                    setEditName(category.name);
                  }}
                >
                  Edit
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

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
