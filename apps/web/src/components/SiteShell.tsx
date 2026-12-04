import { useQuery } from '@tanstack/react-query';
import { Menu, Search, X } from 'lucide-react';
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
      <div className="bg-pine-deep text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
          <p>UK warehouse · Reserve stock for 72 hours · Prices in pounds</p>
          <Link to="/how-it-works" className="rounded-full bg-white/15 px-3 py-1 font-semibold">
            How it works
          </Link>
        </div>
      </div>
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Logo />
          <form className="hidden min-w-0 flex-1 md:block" onSubmit={search}>
            <label className="relative block">
              <span className="sr-only">Search the catalog</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink/40" size={18} />
              <input
                className="field py-3 pr-4 pl-11"
                placeholder="Search the warehouse"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </form>
          <nav className="ml-auto hidden items-center gap-5 text-sm md:flex">
            <NavLink to="/catalog" className={({ isActive }) => (isActive ? 'font-semibold' : 'text-ink/60')}>
              Catalog
            </NavLink>
            <NavLink to="/how-it-works" className={({ isActive }) => (isActive ? 'font-semibold' : 'text-ink/60')}>
              How it works
            </NavLink>
            <AccountLinks signedIn={Boolean(session)} roles={roles} permissions={permissions} onSignOut={signOut} />
          </nav>
          <button
            type="button"
            className="ml-auto md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <nav className="mx-auto hidden max-w-7xl gap-6 overflow-x-auto px-4 pb-3 text-sm md:flex">
          <Link to="/catalog" className="font-semibold whitespace-nowrap">
            All products
          </Link>
          {(categories.data?.data ?? []).map((category) => (
            <Link key={category.id} to={`/catalog/${category.slug}`} className="whitespace-nowrap text-ink/60 hover:text-ink">
              {category.name}
            </Link>
          ))}
        </nav>
        {open ? (
          <div className="space-y-3 border-t border-line px-4 py-4 md:hidden">
            <form onSubmit={search}>
              <input className="field" placeholder="Search products" value={query} onChange={(event) => setQuery(event.target.value)} />
            </form>
            <Link to="/catalog" onClick={() => setOpen(false)}>
              Catalog
            </Link>
            {(categories.data?.data ?? []).map((category) => (
              <Link key={category.id} className="block" to={`/catalog/${category.slug}`} onClick={() => setOpen(false)}>
                {category.name}
              </Link>
            ))}
            <Link to="/how-it-works" onClick={() => setOpen(false)}>
              How it works
            </Link>
            <AccountLinks
              signedIn={Boolean(session)}
              roles={roles}
              permissions={permissions}
              onSignOut={signOut}
              onNavigate={() => setOpen(false)}
            />
          </div>
        ) : null}
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="mt-8 bg-pine-deep text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
              SA Reseller keeps the stock, packs the order, and delivers it. Your customers buy from you.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Shop</p>
            <div className="mt-3 grid gap-2 text-sm text-white/70">
              <Link to="/catalog">Catalog</Link>
              <Link to="/how-it-works">How it works</Link>
              <Link to="/about">About</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Account</p>
            <div className="mt-3 grid gap-2 text-sm text-white/70">
              <Link to="/sign-in">Sign in</Link>
              <Link to="/register">Apply as a reseller</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Legal</p>
            <div className="mt-3 grid gap-2 text-sm text-white/70">
              <Link to="/contact">Contact</Link>
              <Link to="/terms">Terms</Link>
              <Link to="/privacy">Privacy</Link>
            </div>
          </div>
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
      <div className="flex items-center gap-4">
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
