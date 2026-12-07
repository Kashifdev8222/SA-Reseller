import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAccount } from '../lib/account';
import { apiFetch } from '../lib/api';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
import { categoryCover } from '../lib/categoryCovers';
import { useSession } from '../lib/session';
import { getBrowserSupabase } from '../lib/supabase';
import { Logo } from './Logo';

type Category = { id: string; name: string; slug: string };

const shopLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/about', label: 'About' },
];

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const scheduleClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setProductsOpen(false), 160);
  };
  useEffect(() => {
    if (!productsOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setProductsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProductsOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [productsOpen]);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const me = useAccount();
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const catalog = useQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  const coverByCategory = new Map<string, string>();
  for (const product of catalog.data?.data ?? []) {
    if (product.categorySlug && product.imagePath && !coverByCategory.has(product.categorySlug)) {
      coverByCategory.set(product.categorySlug, product.imagePath);
    }
  }
  useEffect(() => {
    void queryClient.prefetchQuery({ queryKey: defaultCatalogKey, queryFn: fetchDefaultCatalog });
  }, [queryClient]);

  const permissions = me.data?.data.permissions ?? [];
  const roles = me.data?.data.roles ?? [];

  async function signOut() {
    queryClient.clear();
    await getBrowserSupabase()?.auth.signOut();
    setOpen(false);
    navigate('/');
  }

  function search(event: FormEvent) {
    event.preventDefault();
    setOpen(false);
    navigate(query.trim() ? `/catalog?q=${encodeURIComponent(query.trim())}` : '/catalog');
  }

  return (
    <div className="min-h-screen bg-[#eef2f2] text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Logo />
          <div ref={menuRef} className="relative hidden min-w-0 flex-1 md:block" onMouseLeave={scheduleClose}>
            <form className="flex h-[52px] items-center rounded-full border border-[#e4e4e4] bg-[#f4f6f6] pr-1 pl-1" onSubmit={search}>
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold"
                aria-expanded={productsOpen}
                onClick={() => setProductsOpen((value) => !value)}
              >
                Catalogue
                <ChevronDown size={15} />
              </button>
              <span className="h-6 w-px bg-[#d7d7d7]" />
              <Search className="ml-3 shrink-0 text-ink/40" size={18} />
              <label className="sr-only" htmlFor="catalog-search">
                Search the catalog
              </label>
              <input
                id="catalog-search"
                className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                placeholder="Search products"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
                Search
              </button>
            </form>
            {productsOpen ? (
              <div className="absolute top-[calc(100%+10px)] right-0 left-0 z-40 rounded-2xl border border-line bg-white p-4 shadow-[0_16px_40px_rgba(17,17,17,0.12)]">
                <div className="grid grid-cols-4 gap-3 xl:grid-cols-7">
                  <Link to="/catalog" className="text-center" onClick={() => setProductsOpen(false)}>
                    <img src="/catalog/cotton-tote.jpg" alt="" className="aspect-square w-full rounded-2xl object-cover" />
                    <span className="mt-2 block text-sm font-semibold">All products</span>
                  </Link>
                  {(categories.data?.data ?? []).map((category) => (
                    <Link key={category.id} to={`/catalog/${category.slug}`} className="text-center" onClick={() => setProductsOpen(false)}>
                      <img
                        src={categoryCover(category.slug, coverByCategory.get(category.slug))}
                        alt=""
                        className="aspect-square w-full rounded-2xl object-cover"
                      />
                      <span className="mt-2 block text-sm font-semibold">{category.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <nav className="hidden items-center gap-1 lg:flex">
            {shopLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  isActive ? 'rounded-full bg-mist px-3 py-2 text-sm font-semibold' : 'rounded-full px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink'
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden md:block">
            <AccountLinks signedIn={Boolean(session)} roles={roles} permissions={permissions} onSignOut={signOut} />
          </div>
          <button
            type="button"
            className="ml-auto grid h-11 w-11 place-items-center rounded-full border border-line bg-white md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        <nav className="mx-auto hidden max-w-7xl flex-wrap items-center gap-1 px-2 md:flex">
          <Link to="/catalog" className="shrink-0 px-3 py-3 text-sm font-medium text-ink/70 hover:text-ink">
            All products
          </Link>
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="shrink-0 px-3 py-3 text-sm font-medium text-ink/70 hover:text-ink">
              {category.name}
            </Link>
          ))}
        </nav>
        <form className="mx-auto max-w-6xl px-4 pb-3 md:hidden" onSubmit={search}>
          <div className="search-bar">
            <Search className="shrink-0 text-ink/40" size={18} />
            <label className="sr-only" htmlFor="catalog-search-mobile">
              Search the catalog
            </label>
            <input
              id="catalog-search-mobile"
              placeholder="Search products"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="submit">Search</button>
          </div>
        </form>
        {open ? (
          <div className="grid gap-1 border-t border-line bg-white px-4 py-3 md:hidden">
            <Link className="py-2 font-semibold" to="/" onClick={() => setOpen(false)}>
              Home
            </Link>
            <p className="pt-2 text-xs font-semibold tracking-[0.12em] text-ink/40 uppercase">Products</p>
            <Link className="py-2 font-semibold" to="/catalog" onClick={() => setOpen(false)}>
              All products
            </Link>
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} className="flex items-center gap-3 py-2 text-ink/80" to={`/catalog/${category.slug}`} onClick={() => setOpen(false)}>
                <img src={categoryCover(category.slug, coverByCategory.get(category.slug))} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                {category.name}
              </Link>
            ))}
            {shopLinks.slice(1).map((link) => (
              <Link key={link.to} className="py-2 font-semibold" to={link.to} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ))}
            <div className="border-t border-line pt-3">
              <AccountLinks
                signedIn={Boolean(session)}
                roles={roles}
                permissions={permissions}
                onSignOut={signOut}
                onNavigate={() => setOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-ink/55">UK wholesale warehouse. Prices in pounds.</p>
          </div>
          <FooterColumn title="Shop">
            <FooterLink to="/">Home</FooterLink>
            <FooterLink to="/catalog">Products</FooterLink>
            <FooterLink to="/how-it-works">How it works</FooterLink>
            <FooterLink to="/about">About</FooterLink>
          </FooterColumn>
          <FooterColumn title="Account">
            <FooterLink to="/register">Apply</FooterLink>
            <FooterLink to="/sign-in">Sign in</FooterLink>
            <FooterLink to="/contact">Contact</FooterLink>
            <FooterLink to="/terms">Terms</FooterLink>
            <FooterLink to="/privacy">Privacy</FooterLink>
          </FooterColumn>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-ink/45">RA Reseller · United Kingdom</p>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-4 grid gap-2.5 text-sm text-ink/60">{children}</div>
    </div>
  );
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="w-fit hover:text-ink hover:underline" to={to}>
      {children}
    </Link>
  );
}

function AccountLinks({
  signedIn,
  roles,
  permissions,
  onSignOut,
  onNavigate,
}: {
  signedIn: boolean;
  roles: string[];
  permissions: string[];
  onSignOut: () => void;
  onNavigate?: () => void;
}) {
  if (!signedIn) {
    return (
      <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
        <Link to="/sign-in" className="rounded-full px-3 py-2 text-sm font-semibold text-ink/75 hover:bg-mist" onClick={onNavigate}>
          Sign in
        </Link>
        <Link to="/register" className="btn px-4 py-2 text-sm" onClick={onNavigate}>
          Apply
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link to="/notices" className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-mist" onClick={onNavigate}>
        Notices
      </Link>
      {roles.includes('reseller') ? (
        <Link to="/app" className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-mist" onClick={onNavigate}>
          Vendor
        </Link>
      ) : null}
      {permissions.includes('admin.access') ? (
        <Link to="/admin" className="rounded-full bg-ink px-3 py-2 text-sm font-semibold text-white" onClick={onNavigate}>
          Owner
        </Link>
      ) : null}
      {permissions.includes('warehouse.access') && !permissions.includes('admin.access') ? (
        <Link to="/warehouse" className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-mist" onClick={onNavigate}>
          Warehouse
        </Link>
      ) : null}
      <button type="button" className="rounded-full px-3 py-2 text-sm font-semibold text-ink/60 hover:bg-mist" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}
