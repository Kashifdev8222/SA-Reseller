import { useQuery } from '@tanstack/react-query';
import { Clock, Menu, PoundSterling, Search, Warehouse, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiFetch, fetchMe } from '../lib/api';
import { useSession } from '../lib/session';
import { getBrowserSupabase } from '../lib/supabase';
import { Logo } from './Logo';

type Category = { id: string; name: string; slug: string };

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { session } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, enabled: Boolean(session) });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories'),
  });
  const permissions = me.data?.data.permissions ?? [];
  const roles = me.data?.data.roles ?? [];

  async function signOut() {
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
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-4 py-4">
          <Logo />
          <form className="hidden min-w-0 md:block" onSubmit={search}>
            <div className="search-bar">
              <Search className="shrink-0 text-ink/40" size={18} />
              <label className="sr-only" htmlFor="catalog-search">
                Search the catalog
              </label>
              <input
                id="catalog-search"
                placeholder="Search the warehouse"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit">Search</button>
            </div>
          </form>
          <div className="hidden justify-self-end md:block">
            <AccountLinks signedIn={Boolean(session)} roles={roles} permissions={permissions} onSignOut={signOut} />
          </div>
          <button
            type="button"
            className="col-start-3 grid h-11 w-11 place-items-center justify-self-end rounded-full border border-line md:hidden"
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
              placeholder="Search the warehouse"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="submit">Search</button>
          </div>
        </form>
        <nav className="mx-auto hidden max-w-7xl flex-wrap items-center gap-x-7 gap-y-2 border-t border-line px-4 py-3.5 text-[15px] md:flex">
          <Link to="/catalog" className="shrink-0 font-semibold whitespace-nowrap">
            All products
          </Link>
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="shrink-0 font-medium whitespace-nowrap text-ink/55 hover:text-ink">
              {category.name}
            </Link>
          ))}
          <NavLink to="/how-it-works" className="shrink-0 font-medium whitespace-nowrap text-ink/55 hover:text-ink">
            How it works
          </NavLink>
        </nav>
        {open ? (
          <div className="grid gap-1 border-t border-line px-4 py-3 md:hidden">
            <Link className="py-2 font-semibold" to="/catalog" onClick={() => setOpen(false)}>
              All products
            </Link>
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} className="py-2" to={`/catalog/${category.slug}`} onClick={() => setOpen(false)}>
                {category.name}
              </Link>
            ))}
            <Link className="py-2" to="/how-it-works" onClick={() => setOpen(false)}>
              How it works
            </Link>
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
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/65">
              RA Reseller keeps the stock, packs the order, and delivers it. Your customers buy from you.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">Shop</p>
            <div className="mt-4 grid gap-2.5 text-sm text-white/65">
              <Link className="hover:text-white" to="/catalog">Catalog</Link>
              <Link className="hover:text-white" to="/how-it-works">How it works</Link>
              <Link className="hover:text-white" to="/about">About</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">Account</p>
            <div className="mt-4 grid gap-2.5 text-sm text-white/65">
              <Link className="hover:text-white" to="/sign-in">Sign in</Link>
              <Link className="hover:text-white" to="/register">Apply as a reseller</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">Legal</p>
            <div className="mt-4 grid gap-2.5 text-sm text-white/65">
              <Link className="hover:text-white" to="/contact">Contact</Link>
              <Link className="hover:text-white" to="/terms">Terms</Link>
              <Link className="hover:text-white" to="/privacy">Privacy</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-white/45">RA Reseller · United Kingdom · Prices in pounds</p>
        </div>
      </footer>
    </div>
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
      <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
        <Link to="/sign-in" className="font-semibold text-ink/70" onClick={onNavigate}>
          Sign in
        </Link>
        <Link to="/register" className="btn px-3 py-2" onClick={onNavigate}>
          Join
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Link to="/notices" onClick={onNavigate}>
        Notices
      </Link>
      {roles.includes('reseller') ? (
        <Link to="/app" onClick={onNavigate}>
          Reseller desk
        </Link>
      ) : null}
      {permissions.includes('admin.access') ? (
        <Link to="/admin" onClick={onNavigate}>
          Admin
        </Link>
      ) : null}
      {permissions.includes('warehouse.access') ? (
        <Link to="/warehouse" onClick={onNavigate}>
          Warehouse
        </Link>
      ) : null}
      <button type="button" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}
