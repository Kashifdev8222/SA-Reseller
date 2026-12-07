import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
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

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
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
    <div className="shop min-h-screen bg-white text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2 sm:px-6">
          <Logo />
          <div className="hidden h-9 min-w-0 flex-1 items-stretch rounded-[6px] bg-[#edf2f2] md:flex">
            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                className="inline-flex h-full items-center gap-1 rounded-[6px] px-4 text-sm text-[#5a6566]"
                aria-expanded={productsOpen}
                onClick={() => setProductsOpen((value) => !value)}
              >
                Catalogue
                <ChevronDown size={16} />
              </button>
              {productsOpen ? (
                <div className="absolute top-[calc(100%+6px)] left-0 z-40 w-40 rounded-lg bg-white py-1 shadow-[0_8px_24px_rgba(17,17,17,0.12)]">
                  <Link className="block px-4 py-2.5 text-sm text-[#15191a] hover:bg-mist" to="/catalog" onClick={() => setProductsOpen(false)}>
                    All products
                  </Link>
                  <Link className="block px-4 py-2.5 text-sm text-[#15191a] hover:bg-mist" to="/how-it-works" onClick={() => setProductsOpen(false)}>
                    How it works
                  </Link>
                </div>
              ) : null}
            </div>
            <form className="flex min-w-0 flex-1 items-center border-l border-[#e3e5e5] px-3" onSubmit={search}>
              <Search className="shrink-0 text-ink/45" size={16} />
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
            </form>
          </div>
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
        <nav className="mx-auto hidden h-11 max-w-7xl flex-wrap items-center justify-start gap-x-1 px-4 sm:px-6 md:flex">
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="px-4 text-[13px] text-[#5a6566] hover:text-[#15191a]">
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
              <Link key={category.id} className="py-2 text-ink/80" to={`/catalog/${category.slug}`} onClick={() => setOpen(false)}>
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
      <footer className="mt-6 border-t border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <Logo />
          <div className="mt-10 grid gap-10 sm:grid-cols-3">
            <FooterColumn title="Shop">
              <FooterLink to="/">Home</FooterLink>
              <FooterLink to="/catalog">All products</FooterLink>
              <FooterLink to="/about">About</FooterLink>
              <FooterLink to="/contact">Contact</FooterLink>
              <FooterLink to="/register">Apply</FooterLink>
            </FooterColumn>
            <FooterColumn title="Discover">
              {(categories.data?.data ?? []).map((category) => (
                <FooterLink key={category.id} to={`/catalog/${category.slug}`}>
                  {category.name}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="Help">
              <FooterLink to="/how-it-works">How it works</FooterLink>
              <FooterLink to="/catalog">Buying</FooterLink>
              <FooterLink to="/register">Selling</FooterLink>
              <FooterLink to="/sign-in">Sign in</FooterLink>
              <FooterLink to="/terms">Terms</FooterLink>
              <FooterLink to="/privacy">Privacy</FooterLink>
            </FooterColumn>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 text-sm text-[#5a6566] sm:px-6">
            <Link className="hover:text-[#15191a] hover:underline" to="/privacy">Privacy</Link>
            <Link className="hover:text-[#15191a] hover:underline" to="/terms">Terms</Link>
            <Link className="hover:text-[#15191a] hover:underline" to="/contact">Contact</Link>
            <span className="sm:ml-auto">RA Reseller · United Kingdom</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-base font-medium text-[#15191a]">{title}</p>
      <div className="mt-5 grid gap-3 text-sm text-[#5a6566]">{children}</div>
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
        <Link to="/sign-in" className="px-3 text-sm text-[#5a6566] hover:text-[#15191a]" onClick={onNavigate}>
          Sign in
        </Link>
        <Link to="/register" className="shop-btn shop-btn-sm" onClick={onNavigate}>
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
