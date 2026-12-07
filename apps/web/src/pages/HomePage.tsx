import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard, ProductSkeleton, type ShopCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';

type Named = { id: string; name: string; slug: string };

const PER_ROW = 5;
const LEAD_ROWS = 3;
const photos = [
  '/catalog/steel-kettle.jpg',
  '/catalog/table-lamp.jpg',
  '/catalog/cotton-towels.jpg',
  '/catalog/studio-headphones.jpg',
  '/catalog/glass-carafe.jpg',
  '/catalog/stoneware-mug.jpg',
  '/catalog/wool-throw.jpg',
  '/catalog/cotton-tote.jpg',
  '/catalog/cedar-candle.jpg',
  '/catalog/linen-notebook.jpg',
];
const standIns = [
  ['Oak tray', 'Home', 'home', 'Harbour & Co', 2400],
  ['Ceramic bowl', 'Kitchen', 'kitchen', 'Northloom', 1800],
  ['Linen cushion', 'Textiles', 'textiles', 'Harbour & Co', 3200],
  ['Desk clock', 'Home', 'home', 'Northloom', 2800],
  ['Glass tumbler', 'Kitchen', 'kitchen', 'Harbour & Co', 1200],
  ['Wool cushion', 'Textiles', 'textiles', 'Northloom', 3600],
  ['Cotton napkin', 'Textiles', 'textiles', 'Harbour & Co', 900],
  ['Brass hook', 'Home', 'home', 'Northloom', 800],
  ['Stone dish', 'Kitchen', 'kitchen', 'Harbour & Co', 1600],
  ['Paper shade', 'Home', 'home', 'Northloom', 2200],
  ['Cedar diffuser', 'Home fragrance', 'home-fragrance', 'Northloom', 2600],
  ['Ink pen set', 'Stationery', 'stationery', 'Harbour & Co', 1400],
  ['Kitchen board', 'Kitchen', 'kitchen', 'Northloom', 2100],
  ['Tea towel', 'Textiles', 'textiles', 'Harbour & Co', 1100],
  ['Linen apron', 'Textiles', 'textiles', 'Northloom', 2900],
  ['Candle holder', 'Home fragrance', 'home-fragrance', 'Harbour & Co', 1900],
  ['Notebook set', 'Stationery', 'stationery', 'Northloom', 1500],
  ['Throw pillow', 'Textiles', 'textiles', 'Harbour & Co', 3400],
  ['Storage box', 'Home', 'home', 'Northloom', 2700],
  ['Serving board', 'Kitchen', 'kitchen', 'Harbour & Co', 2300],
] as const;

function standInCards(): ShopCard[] {
  return standIns.map(([name, categoryName, categorySlug, brandName, price], index) => ({
    id: `stand-in-${index}`,
    name,
    slug: 'catalog',
    href: '/catalog',
    brandName,
    categoryName,
    categorySlug,
    suggestedRetailMinor: price,
    inStock: true,
    imagePath: photos[index % photos.length],
  }));
}

export function HomePage() {
  const products = useQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/categories'),
  });
  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiFetch<{ data: Named[] }>('/catalog/brands'),
  });
  const [extraRows, setExtraRows] = useState(0);
  const listed = products.data ? [...products.data.data, ...standInCards()] : [];
  const lead = listed.slice(0, LEAD_ROWS * PER_ROW);
  const tailStart = LEAD_ROWS * PER_ROW;
  const tailEnd = tailStart + PER_ROW * (1 + extraRows * 2);
  const tail = listed.slice(tailStart, tailEnd);
  const hasMore = tailEnd < listed.length;
  const brandSlug = new Map((brands.data?.data ?? []).map((brand) => [brand.name, brand.slug]));
  const categoryChips = categoryLinks(categories.data?.data ?? [], listed, brandSlug);
  const brandChips = brandLinks(brands.data?.data ?? [], listed);

  return (
    <div>
      <section className="shop-hero relative h-[420px] w-full overflow-hidden sm:h-[585px]">
        <img src="/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[68%_center]" />
        <div className="relative mx-auto flex h-full max-w-7xl items-center px-4 sm:px-6">
          <div className="w-full max-w-[384px] rounded-[12px] bg-white p-8">
            <h1>Buy the stock. We store it and send it.</h1>
            <Link to="/catalog" className="shop-btn mt-6 w-full">
              Browse the catalog
            </Link>
            <Link to="/how-it-works" className="mt-3 block text-center text-base font-medium text-pine">
              How it works
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {products.isError ? <p className="text-sm text-clay">The catalog could not be loaded.</p> : null}
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {products.isLoading
            ? Array.from({ length: LEAD_ROWS * PER_ROW }, (_, index) => <ProductSkeleton key={index} />)
            : lead.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 pb-2 sm:px-6 lg:grid-cols-2">
        <ChipPanel title="Categories" chips={categoryChips} />
        <ChipPanel title="Brands" chips={brandChips} />
      </section>

      {tail.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {tail.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {hasMore ? (
        <div className="flex justify-center py-8">
          <button type="button" className="shop-btn" onClick={() => setExtraRows((count) => count + 1)}>
            See more
          </button>
        </div>
      ) : (
        <div className="h-8" />
      )}
    </div>
  );
}

function ChipPanel({ title, chips }: { title: string; chips: { key: string; label: string; to: string }[] }) {
  return (
    <div className="shop-panel rounded-lg border border-line px-8 py-6">
      <h2>{title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {chips.map((chip) => (
          <Link key={chip.key} to={chip.to} className="rounded-md border border-line px-3 py-1.5 text-sm text-[#15191a] hover:border-[#15191a]">
            {chip.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function categoryLinks(categories: Named[], products: ShopCard[], brandSlug: Map<string, string>) {
  const chips = categories.map((category) => ({
    key: category.id,
    label: category.name,
    to: `/catalog/${category.slug}`,
  }));
  const seen = new Set<string>();
  for (const product of products) {
    if (!product.categorySlug || !product.categoryName || !product.brandName) continue;
    const slug = brandSlug.get(product.brandName);
    if (!slug) continue;
    const key = `${product.categorySlug}:${slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    chips.push({
      key,
      label: `${product.categoryName} | ${product.brandName}`,
      to: `/catalog/${product.categorySlug}?brand=${slug}`,
    });
  }
  return chips;
}

function brandLinks(brands: Named[], products: ShopCard[]) {
  const chips = brands.map((brand) => ({
    key: brand.id,
    label: brand.name,
    to: `/catalog?brand=${brand.slug}`,
  }));
  const seen = new Set<string>();
  for (const product of products) {
    if (!product.categorySlug || !product.categoryName || !product.brandName) continue;
    const brand = brands.find((item) => item.name === product.brandName);
    if (!brand) continue;
    const key = `${brand.slug}:${product.categorySlug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    chips.push({
      key,
      label: `${brand.name} | ${product.categoryName}`,
      to: `/catalog/${product.categorySlug}?brand=${brand.slug}`,
    });
  }
  return chips;
}
