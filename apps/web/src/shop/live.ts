import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useSession } from '../lib/session';
import type { Product } from './platform';

type Card = {
  slug: string;
  name: string;
  description: string | null;
  categoryName: string | null;
  brandName: string | null;
  suggestedRetailMinor: number | null;
  wholesaleFromMinor?: number | null;
  inStock: boolean;
  imagePath: string | null;
  availableQuantity?: number;
  variantId?: string | null;
};

export type LiveProduct = Product & { imageUrl?: string; variantId?: string };

function toProduct(card: Card, index: number): LiveProduct {
  return {
    id: card.slug,
    name: card.name,
    category: card.categoryName ?? 'Catalogue',
    brand: card.brandName ?? 'RA Reseller',
    sku: card.slug,
    price: (card.wholesaleFromMinor ?? 0) / 100,
    retail: (card.suggestedRetailMinor ?? 0) / 100,
    stock: card.availableQuantity ?? (card.inStock ? 1 : 0),
    image: index % 12,
    tag: card.inStock ? 'In stock' : 'Out of stock',
    description: card.description ?? '',
    imageUrl: card.imagePath ?? undefined,
    variantId: card.variantId ?? undefined,
  };
}

export function useLiveCatalog() {
  const { ready, session } = useSession();
  const [items, setItems] = useState<LiveProduct[]>([]);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!ready) return;
    let cancel = false;
    setSettled(false);
    apiFetch<{ data: Card[] }>('/catalog/products?limit=48&sort=newest')
      .then((body) => {
        if (!cancel) setItems(body.data.map(toProduct));
      })
      .catch(() => {
        if (!cancel) setItems([]);
      })
      .finally(() => {
        if (!cancel) setSettled(true);
      });
    return () => {
      cancel = true;
    };
  }, [ready, session?.access_token]);
  const categories = ['All products', ...new Set(items.map((item) => item.category))];
  return { products: items, categories, live: items.length > 0, settled };
}
