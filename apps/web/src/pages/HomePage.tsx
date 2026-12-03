import { formatPence } from '@sa/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductPhoto } from '../components/ProductPhoto';
import { apiFetch } from '../lib/api';

type Card = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  categoryName: string | null;
  suggestedRetailMinor: number | null;
  wholesaleFromMinor?: number;
  inStock: boolean;
  imagePath: string | null;
};

type Category = { id: string; name: string; slug: string };

export function HomePage() {
  const products = useQuery({
    queryKey: ['home-catalog'],
    queryFn: () => apiFetch<{ data: Card[] }>('/catalog/products?limit=8&sort=newest'),
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });

  return (
    <div>
      <section className="border-b border-line bg-mist">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 py-10">
          <div>
            <p className="text-sm font-medium text-pine">Wholesale catalog</p>
            <h1 className="mt-2 max-w-xl text-4xl text-pine-deep md:text-5xl">Stock in our warehouse. Sell it on your channel.</h1>
          </div>
          <Link to="/catalog" className="btn">
            Shop all products
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl">New in the warehouse</h2>
          <Link to="/catalog" className="text-sm font-semibold text-pine">
            See all
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {(products.data?.data ?? []).map((product) => (
            <Link key={product.id} to={`/catalog/product/${product.slug}`} className="group border border-line bg-white">
              <ProductPhoto name={product.name} imagePath={product.imagePath} />
              <div className="p-3">
                <p className="text-xs text-ink/50">{product.brandName}</p>
                <h3 className="mt-1 text-base leading-snug font-medium tracking-normal">{product.name}</h3>
                <p className="mt-2 text-sm font-semibold">
                  {product.wholesaleFromMinor !== undefined
                    ? formatPence(product.wholesaleFromMinor)
                    : product.suggestedRetailMinor === null
                      ? 'Trade price on request'
                      : formatPence(product.suggestedRetailMinor)}
                </p>
                <p className={`mt-1 text-xs ${product.inStock ? 'text-ok' : 'text-ink/45'}`}>
                  {product.inStock ? 'In stock' : 'Out of stock'}
                </p>
              </div>
            </Link>
          ))}
        </div>
        {products.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading products…</p> : null}
      </section>

      <section className="border-y border-line bg-mist">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {(categories.data?.data ?? []).slice(0, 4).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="bg-white p-5">
              <p className="text-xs text-ink/50">Category</p>
              <h2 className="mt-1 text-2xl">{category.name}</h2>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-3">
        <article>
          <p className="text-sm font-semibold text-pine">01</p>
          <h2 className="mt-2 text-xl">Reserve or buy</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/70">Hold units for 72 hours, or purchase at the wholesale price. Payment online confirms the purchase.</p>
        </article>
        <article>
          <p className="text-sm font-semibold text-pine">02</p>
          <h2 className="mt-2 text-xl">Sell it yourself</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/70">Your customer pays you. They do not create an account on SA Reseller.</p>
        </article>
        <article>
          <p className="text-sm font-semibold text-pine">03</p>
          <h2 className="mt-2 text-xl">We pack and send</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/70">Parcels to your customer can carry your brand. Packing is a warehouse step, not a charge.</p>
        </article>
      </section>
    </div>
  );
}
