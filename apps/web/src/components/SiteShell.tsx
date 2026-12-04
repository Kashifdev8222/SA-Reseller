import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Clock, Menu, PoundSterling, Search, Warehouse, X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAccount } from '../lib/account';
import { apiFetch } from '../lib/api';
import { defaultCatalogKey, fetchDefaultCatalog } from '../lib/catalog';
import { useSession } from '../lib/session';
import { getBrowserSupabase } from '../lib/supabase';
import { Logo } from './Logo';

type Category = { id: string; name: string; slug: string };

const shopLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/about', label: 'About' },
];

function ProductsMenu({ categories, onNavigate }: { categories: Category[]; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Products
        <ChevronDown size={14} />
      </button>
      {open ? (
        <div className="absolute top-full left-0 z-40 w-56 pt-2">
          <div className="rounded-2xl border border-line bg-white p-2 shadow-[0_12px_32px_rgba(17,17,17,0.12)]">
            <Link
              to="/catalog"
              className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-mist"
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
            >
              All products
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/catalog/${category.slug}`}
                className="block rounded-lg px-3 py-2 text-sm hover:bg-mist"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const me = useAccount();
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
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
    <div className="min-h-screen bg-mist text-ink">
      <div className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-x-8 px-4 py-2.5 text-[13px] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <Warehouse size={14} /> UK warehouse
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <Clock size={14} /> Reserve for 72 hours
          </span>
          <span className="hidden items-center gap-1.5 md:inline-flex">
            <PoundSterling size={14} /> Prices in pounds
          </span>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3.5">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive
                  ? 'rounded-full bg-mist px-3.5 py-2 text-sm font-semibold'
                  : 'rounded-full px-3.5 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink'
              }
            >
              Home
            </NavLink>
            <ProductsMenu categories={categories.data?.data ?? []} />
            {shopLinks.slice(1).map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  isActive
                    ? 'rounded-full bg-mist px-3.5 py-2 text-sm font-semibold'
                    : 'rounded-full px-3.5 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink'
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <form className="hidden min-w-0 flex-1 md:block" onSubmit={search}>
            <div className="search-bar">
              <Search className="shrink-0 text-ink/40" size={18} />
              <label className="sr-only" htmlFor="catalog-search">
                Search the catalog
              </label>
              <input
                id="catalog-search"
                placeholder="Search products"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit">Search</button>
            </div>
          </form>
          <div className="hidden md:block">
            <AccountLinks signedIn={Boolean(session)} roles={roles} permissions={permissions} onSignOut={signOut} />
          </div>
          <button
            type="button"
            className="ml-auto grid h-11 w-11 place-items-center rounded-full border border-line bg-white lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        <form className="mx-auto max-w-7xl px-4 pb-3 md:hidden" onSubmit={search}>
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
          <div className="grid gap-1 border-t border-line bg-white px-4 py-3 lg:hidden">
            <Link className="py-2 font-semibold" to="/" onClick={() => setOpen(false)}>
              Home
            </Link>
            <p className="pt-2 text-xs font-semibold tracking-[0.12em] text-ink/40 uppercase">Products</p>
            <Link className="py-2 font-semibold" to="/catalog" onClick={() => setOpen(false)}>
              All products
            </Link>
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} className="py-2 text-ink/70" to={`/catalog/${category.slug}`} onClick={() => setOpen(false)}>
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
      <footer className="bg-ink text-white">
        <div className="mx-auto max-w-7xl px-4 pt-16">
          <div className="grid gap-12 border-b border-white/10 pb-12 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
            <div>
              <Logo light />
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/70">
                RA Reseller is a UK wholesale warehouse. We list the products, keep the stock, pack each order, and deliver it. You sell through your own shop, and your customer pays you.
              </p>
            </div>
            <FooterColumn title="Shop">
              <FooterLink to="/">Home</FooterLink>
              <FooterLink to="/catalog">All products</FooterLink>
              <FooterLink to="/how-it-works">How an order is sent</FooterLink>
              <FooterLink to="/about">About the warehouse</FooterLink>
            </FooterColumn>
            <FooterColumn title="Accounts">
              <FooterLink to="/register">Apply for a vendor account</FooterLink>
              <FooterLink to="/sign-in">Sign in</FooterLink>
              <FooterLink to="/how-it-works">Reserve stock or pay wholesale</FooterLink>
            </FooterColumn>
            <FooterColumn title="Company">
              <FooterLink to="/contact">Contact</FooterLink>
              <FooterLink to="/terms">Terms</FooterLink>
              <FooterLink to="/privacy">Privacy</FooterLink>
            </FooterColumn>
          </div>
          <div className="grid gap-4 py-8 text-sm leading-relaxed text-white/65 sm:grid-cols-2 lg:grid-cols-4">
            <p>Every product in the catalog is listed and stored by RA Reseller.</p>
            <p>Reserve units for 72 hours with no deposit, or pay the wholesale price online.</p>
            <p>Delivery is charged at the price we set. Packing is part of the warehouse work and is not a separate fee.</p>
            <p>We deliver the parcel. Your customer does not create an account on this website.</p>
          </div>
          <div className="border-t border-white/10">
            <p className="py-5 text-xs text-white/45">RA Reseller · United Kingdom · Prices in pounds</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold tracking-wide">{title}</p>
      <div className="mt-4 grid gap-2.5 text-sm text-white/65">{children}</div>
    </div>
  );
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="hover:text-white" to={to}>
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
