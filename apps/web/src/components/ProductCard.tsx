import { formatPence } from '@sa/contracts';
import { Link } from 'react-router-dom';
import { ProductPhoto } from './ProductPhoto';

export type ShopCard = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  suggestedRetailMinor: number | null;
  wholesaleFromMinor?: number | null;
  inStock: boolean;
  imagePath: string | null;
  availableQuantity?: number;
};

export function ProductCard({ product }: { product: ShopCard }) {
  const price =
    product.wholesaleFromMinor !== undefined && product.wholesaleFromMinor !== null
      ? formatPence(product.wholesaleFromMinor)
      : product.suggestedRetailMinor === null
        ? 'Trade price'
        : formatPence(product.suggestedRetailMinor);
  const label = product.wholesaleFromMinor !== undefined ? 'Wholesale' : 'Suggested retail';

  return (
    <Link to={`/catalog/product/${product.slug}`} className="group block bg-white">
      <div className="relative overflow-hidden bg-mist">
        <ProductPhoto name={product.name} imagePath={product.imagePath} />
        <span className={`absolute top-3 left-3 rounded px-2 py-1 text-[11px] font-semibold ${product.inStock ? 'bg-white text-ok' : 'bg-white text-ink/50'}`}>
          {product.inStock ? 'In stock' : 'Out of stock'}
        </span>
      </div>
      <div className="px-1 py-3">
        <p className="text-[11px] font-medium tracking-wide text-ink/45 uppercase">{product.brandName ?? 'SA Reseller'}</p>
        <h3 className="mt-1 text-[15px] leading-snug font-medium tracking-normal group-hover:underline">{product.name}</h3>
        <p className="mt-2 text-sm font-semibold">{price}</p>
        <p className="text-[11px] text-ink/45">
          {label}
          {product.availableQuantity !== undefined ? ` · ${product.availableQuantity} available` : ''}
        </p>
      </div>
    </Link>
  );
}
