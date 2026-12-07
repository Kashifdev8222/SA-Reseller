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
  href?: string;
};

export function ProductSkeleton() {
  return (
    <div>
      <div className="aspect-[2/3] animate-pulse rounded-[6px] bg-[#edf2f2]" />
      <div className="space-y-2 px-1 pt-2">
        <div className="h-4 w-16 animate-pulse rounded bg-[#edf2f2]" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-[#edf2f2]" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-[#edf2f2]" />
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
      to={product.href ?? `/catalog/product/${product.slug}`}
      className="block min-w-0"
    >
      <div className="aspect-[2/3] overflow-hidden rounded-[6px] bg-[#edf2f2]">
        {product.imagePath ? (
          <img src={product.imagePath} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <ProductPhoto name={product.name} imagePath={product.imagePath} />
        )}
      </div>
      <div className="px-1 pt-2">
        <p className="text-base font-medium text-pine">{price}</p>
        <p className="mt-0.5 truncate text-sm text-[#15191a]">{product.name}</p>
        <p className="mt-0.5 truncate text-[13px] text-[#5a6566]">{[product.brandName, product.inStock ? (trade ? 'Wholesale' : 'Suggested retail') : 'Out of stock'].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  );
}
