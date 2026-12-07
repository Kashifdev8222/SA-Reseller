import { formatPence } from '@sa/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProductPhoto } from '../components/ProductPhoto';
import { useAccount } from '../lib/account';
import { ApiError, apiFetch } from '../lib/api';
import { useSession } from '../lib/session';

type Variant = {
  id: string;
  name: string;
  sku?: string;
  suggestedRetailMinor: number | null;
  inStock: boolean;
  reservationEligible: boolean;
  wholesalePriceMinor?: number;
  availableQuantity?: number;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryName: string | null;
  categorySlug: string | null;
  brandName: string | null;
  imagePath: string | null;
  variants: Variant[];
};

export function ProductPage() {
  const { slug = '' } = useParams();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState('');
  const me = useAccount();
  const product = useQuery({
    queryKey: ['product', slug, Boolean(session)],
    queryFn: () => apiFetch<{ data: Product }>(`/catalog/products/${slug}`),
  });
  const variant = product.data?.data.variants[0];
  const canTrade = me.data?.data.reseller?.status === 'active';

  const reserve = useMutation({
    mutationFn: () =>
      apiFetch('/reservations', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ variantId: variant?.id, quantity }),
      }),
    onSuccess: () => {
      setNotice('Reserved for 72 hours. This is not a purchase and nothing has been paid.');
      queryClient.invalidateQueries({ queryKey: ['product', slug] });
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
  });
  const purchase = useMutation({
    mutationFn: () =>
      apiFetch<{ data: { id: string } }>('/purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ variantId: variant?.id, quantity }),
      }),
    onSuccess: async (result) => {
      const purchaseId = result.data.id;
      try {
        const checkout = await apiFetch<{ data: { url: string } }>('/payments/checkout', {
          method: 'POST',
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: JSON.stringify({ purchaseId }),
        });
        window.location.assign(checkout.data.url);
      } catch (error) {
        setNotice(
          error instanceof ApiError
            ? `${error.message} The purchase is saved. Open Reservations and use Pay with Stripe.`
            : 'The purchase is saved. Open Reservations and use Pay with Stripe.',
        );
        queryClient.invalidateQueries({ queryKey: ['purchases'] });
      }
    },
  });

  if (product.isLoading) {
    return (
      <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 lg:grid-cols-2">
        <div className="aspect-[4/5] animate-pulse rounded-2xl bg-[#f6f6f6]" />
        <div className="space-y-4 pt-4">
          <div className="h-4 w-32 animate-pulse rounded bg-[#ececec]" />
          <div className="h-10 w-2/3 animate-pulse rounded bg-[#ececec]" />
          <div className="h-24 animate-pulse rounded-3xl bg-white" />
        </div>
      </section>
    );
  }
  if (product.isError || !product.data) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="text-4xl text-pine-deep">Product not found</h1>
      </section>
    );
  }

  const item = product.data.data;
  const actionError = reserve.error ?? purchase.error;

  return (
    <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 lg:grid-cols-2">
      <div className="flex aspect-[4/5] min-w-0 items-center justify-center overflow-hidden rounded-2xl bg-[#f6f6f6]">
        {item.imagePath ? (
          <img src={item.imagePath} alt={item.name} className="h-full w-full object-contain" />
        ) : (
          <ProductPhoto name={item.name} imagePath={item.imagePath} />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-ink/55">
          <Link to="/" className="hover:text-ink">Home</Link>
          {' / '}
          <Link to={item.categorySlug ? `/catalog/${item.categorySlug}` : '/catalog'} className="hover:text-ink">{item.categoryName ?? 'Catalog'}</Link>
          {item.brandName ? ` / ${item.brandName}` : ''}
        </p>
        <h1 className="mt-2 text-4xl tracking-tight">{item.name}</h1>
        <p className="mt-2 text-sm text-ink/50">Stored in the UK warehouse and sent by RA Reseller.</p>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink/75">{item.description}</p>
        {variant ? (
          <div className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {variant.wholesalePriceMinor !== undefined ? (
                  <>
                    <p className="text-sm text-ink/55">Wholesale price</p>
                    <p className="text-3xl font-semibold text-pine">{formatPence(variant.wholesalePriceMinor)}</p>
                    <p className="mt-2 text-sm text-ink/70">
                      Suggested retail {variant.suggestedRetailMinor === null ? 'not set' : formatPence(variant.suggestedRetailMinor)}
                      {variant.availableQuantity !== undefined ? ` · ${variant.availableQuantity} available` : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-ink/55">Suggested retail</p>
                    <p className="text-3xl font-semibold text-pine">
                      {variant.suggestedRetailMinor === null ? 'Not published' : formatPence(variant.suggestedRetailMinor)}
                    </p>
                    <p className="mt-2 text-sm text-ink/70">Wholesale price is visible after an active reseller signs in.</p>
                  </>
                )}
              </div>
              <span className={`rounded-full px-3 py-1 text-sm ${variant.inStock ? 'bg-pine text-paper' : 'bg-mist'}`}>
                {variant.inStock ? 'In stock' : 'Out of stock'}
              </span>
            </div>
            {canTrade && variant.reservationEligible ? (
              <div className="mt-6 flex flex-wrap items-end gap-3">
                <label className="text-sm">
                  Quantity
                  <input
                    className="field mt-1 w-28"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))}
                  />
                </label>
                <button className="btn" type="button" disabled={reserve.isPending} onClick={() => reserve.mutate()}>
                  {reserve.isPending ? 'Reserving…' : 'Reserve 72 hours'}
                </button>
                <button className="btn btn-clay" type="button" disabled={purchase.isPending} onClick={() => purchase.mutate()}>
                  {purchase.isPending ? 'Saving…' : 'Purchase'}
                </button>
                <Link to="/app/fulfillment" className="btn btn-ghost">
                  Request fulfillment
                </Link>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={session ? '/app' : '/sign-in'} className="btn">
                  {session ? 'Account status' : 'Sign in'}
                </Link>
                <Link to="/register" className="btn btn-ghost">
                  Apply as a reseller
                </Link>
              </div>
            )}
            {notice ? <p className="mt-4 text-sm text-pine">{notice}</p> : null}
            {actionError ? (
              <p className="mt-4 text-sm text-clay">{actionError instanceof ApiError ? actionError.message : 'That did not save.'}</p>
            ) : null}
            {canTrade ? (
              <p className="mt-4 text-sm leading-relaxed text-ink/65">
                A reservation holds stock for 72 hours and takes no payment. Purchase opens Stripe for the full wholesale amount and holds that stock for 30 minutes. UK tracked is the delivery method. An admin still enters the delivery price before a parcel can be confirmed.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-8 text-ink/70">This product has no active variant.</p>
        )}
      </div>
    </section>
  );
}
