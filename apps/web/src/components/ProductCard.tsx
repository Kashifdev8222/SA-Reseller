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
      className="group block min-w-0 overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04),0_10px_24px_rgba(17,17,17,0.06)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(17,17,17,0.1)]"
    >
      <div className="relative bg-[#f3f3f3]">
        <ProductPhoto name={product.name} imagePath={product.imagePath} />
        <span
          className={`absolute top-2.5 left-2.5 rounded-md bg-white px-2 py-1 text-[11px] font-semibold shadow-sm ${
            product.inStock ? 'text-ok' : 'text-ink/45'
          }`}
        >
          {product.inStock ? 'In stock' : 'Out of stock'}
        </span>
      </div>
      <div className="px-3.5 pt-3 pb-4">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-ink/40 uppercase">{product.brandName ?? 'RA Reseller'}</p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-[15px] leading-5 font-semibold tracking-normal">{product.name}</h3>
        {product.categoryName ? <p className="mt-1 text-xs text-ink/45">{product.categoryName}</p> : null}
        <p className="mt-2 text-lg font-extrabold tracking-tight">{price}</p>
        <p className="text-xs text-ink/45">{trade ? 'Wholesale' : 'Suggested retail'}</p>
      </div>
    </Link>
  );
}
