import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useSession } from '../lib/session';
import type { Product } from './platform';

type Card = {
  id: string;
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

export type LiveProduct = Product & { imageUrl?: string; variantId?: string; productId?: string };

function toProduct(card: Card, index: number): LiveProduct {
  return {
    id: card.slug,
    productId: card.id,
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
  const query = useQuery({
    queryKey: ['catalog', 'products', session?.user?.id ?? 'guest'],
    enabled: ready,
    queryFn: () => apiFetch<{ data: Card[] }>('/catalog/products?limit=100&sort=newest'),
    staleTime: 15_000,
  });
  const items = (query.data?.data ?? []).map(toProduct);
  const categories = ['All products', ...new Set(items.map((item) => item.category))];
  return { products: items, categories, live: items.length > 0, settled: ready && !query.isLoading };
}
