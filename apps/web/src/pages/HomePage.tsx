import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton } from '../components/ProductCard';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
import { categoryCover } from '../lib/categoryCovers';
import { apiFetch } from '../lib/api';

type Category = { id: string; name: string; slug: string };

const steps = [
  {
    number: '1',
    title: 'Choose the product',
    body: 'The catalog is ours. The stock is already in the UK warehouse. You pick what to sell on your own shop.',
  },
  {
    number: '2',
    title: 'Reserve or pay',
    body: 'Hold the units for 72 hours with no deposit, or pay the full wholesale price online before the stock is allocated.',
  },
  {
    number: '3',
    title: 'We pack and send',
    body: 'Tell us the customer’s name and address. We pack the parcel and deliver it. Packing is not a separate charge.',
  },
];

export function HomePage() {
  const products = useQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const listed = products.data?.data ?? [];
  const featured = listed.slice(0, 8);
  const coverByCategory = new Map<string, string>();
  for (const product of listed) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }

  return (
    <div>
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 md:grid-cols-2 md:py-10">
          <div>
            <h1 className="text-3xl leading-tight font-medium tracking-tight sm:text-4xl">Buy the stock. We store it and send it.</h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink/70">
              RA Reseller lists the products and keeps them in the United Kingdom. You sell them on your own shop. Your customer pays you. We pack the order and deliver it.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link to="/catalog" className="btn px-5 py-3">
                Browse the catalog
              </Link>
              <Link to="/register" className="text-sm font-semibold text-pine">
                Apply to buy wholesale
              </Link>
            </div>
          </div>
          <img
            src="/catalog/cotton-towels.jpg"
            alt="Cotton towels stored in the RA Reseller warehouse"
            className="h-56 w-full rounded-xl object-cover object-center sm:h-72"
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="text-lg font-medium">Categories</h2>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-5">
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="flex w-20 flex-col items-center gap-2 text-center">
              <img
                src={categoryCover(category.slug, coverByCategory.get(category.slug))}
                alt=""
                className="h-16 w-16 rounded-full object-cover"
              />
              <span className="text-xs leading-4">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-10">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-lg font-medium">In the warehouse</h2>
          <Link to="/catalog" className="text-sm font-semibold text-pine">
            All products
          </Link>
        </div>
        <p className="mt-1 text-sm text-ink/55">A suggested retail price. An approved vendor sees the wholesale price after signing in.</p>
          {products.isError ? <p className="mt-6 text-sm text-clay">The catalog could not be loaded.</p> : null}
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
            {products.isLoading
              ? Array.from({ length: 8 }, (_, index) => <ProductSkeleton key={index} />)
              : featured.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <h2 className="text-lg font-medium">How an order works</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.number}>
              <h3 className="text-sm font-semibold">{step.number}. {step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">{step.body}</p>
            </li>
          ))}
        </ol>
        <Link to="/how-it-works" className="mt-4 inline-block text-sm font-semibold text-pine">
          Read the full steps
        </Link>
      </section>
    </div>
  );
}
