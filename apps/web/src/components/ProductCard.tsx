import { formatPence } from '@sa/contracts';
import { Link } from 'react-router-dom';
import { ProductPhoto } from './ProductPhoto';

export type ShopCard = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  categoryName?: string | null;
  categorySlug?: string | null;
  suggestedRetailMinor: number | null;
  wholesaleFromMinor?: number | null;
  inStock: boolean;
  imagePath: string | null;
  availableQuantity?: number;
};

export function ProductSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
      <div className="aspect-square animate-pulse bg-[#ececec]" />
      <div className="space-y-2 px-3.5 py-4">
        <div className="h-3 w-16 animate-pulse rounded bg-[#ececec]" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-[#ececec]" />
        <div className="h-5 w-20 animate-pulse rounded bg-[#ececec]" />
      </div>
    </div>
  );
}

export function ProductCard({ product }: { product: ShopCard }) {
  const trade = product.wholesaleFromMinor !== undefined && product.wholesaleFromMinor !== null;
  const price = trade
    ? formatPence(product.wholesaleFromMinor as number)
    : product.suggestedRetailMinor === null
      ? 'Trade price'
      : formatPence(product.suggestedRetailMinor);

  return (
    <Link
      to={`/catalog/product/${product.slug}`}
      className="block min-w-0 overflow-hidden rounded-lg bg-white"
    >
      <div className="bg-[#f3f3f3]">
        <ProductPhoto name={product.name} imagePath={product.imagePath} />
      </div>
      <div className="px-1 pt-2 pb-3">
        <p className="text-sm font-medium">{price}</p>
        <h3 className="mt-1 line-clamp-2 text-sm leading-5 text-ink/80">{product.name}</h3>
        <p className="mt-1 text-xs text-ink/45">{product.brandName ?? 'RA Reseller'}</p>
        <p className={`mt-1 text-xs ${product.inStock ? 'text-ok' : 'text-ink/40'}`}>{product.inStock ? (trade ? 'Wholesale · in stock' : 'Suggested retail · in stock') : 'Out of stock'}</p>
      </div>
    </Link>
  );
}
