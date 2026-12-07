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
      className="block min-w-0"
    >
      <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl bg-[#f6f6f6]">
        {product.imagePath ? (
          <img src={product.imagePath} alt={product.name} className="h-full w-full object-contain" />
        ) : (
          <ProductPhoto name={product.name} imagePath={product.imagePath} />
        )}
      </div>
      <div className="pt-2">
        <p className="text-sm font-semibold text-pine">{price}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm leading-5">{product.name}</h3>
        <p className="mt-0.5 text-xs text-ink/50">{[product.brandName, product.inStock ? (trade ? 'Wholesale' : 'Suggested retail') : 'Out of stock'].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  );
}
