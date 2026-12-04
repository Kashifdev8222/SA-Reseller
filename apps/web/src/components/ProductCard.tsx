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
      className="group block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative">
        <ProductPhoto name={product.name} imagePath={product.imagePath} />
        <span
          className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            product.inStock ? 'bg-white text-ok' : 'bg-white/90 text-ink/50'
          }`}
        >
          {product.inStock ? 'In stock' : 'Out of stock'}
        </span>
      </div>
      <div className="px-3 pt-3 pb-4">
        <p className="text-[11px] font-semibold tracking-wide text-ink/40 uppercase">{product.brandName ?? 'SA Reseller'}</p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 font-semibold tracking-normal">{product.name}</h3>
        <p className="mt-2 text-base font-extrabold">{price}</p>
        <p className="text-[11px] text-ink/45">{trade ? 'Wholesale' : 'Suggested retail'}</p>
      </div>
    </Link>
  );
}
