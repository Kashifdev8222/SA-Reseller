import { useQuery } from '@tanstack/react-query';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { fetchMe } from '../lib/api';
import { useSession } from '../lib/session';
import { getBrowserSupabase } from '../lib/supabase';

const links = [
  { to: '/catalog', label: 'Catalog' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/about', label: 'About' },
];

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { session } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, enabled: Boolean(session) });
  const permissions = me.data?.data.permissions ?? [];
  const roles = me.data?.data.roles ?? [];

  async function signOut() {
    await getBrowserSupabase()?.auth.signOut();
    setOpen(false);
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line bg-pine-deep text-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="font-display text-2xl tracking-tight" onClick={() => setOpen(false)}>
            SA Reseller
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  isActive ? 'text-white' : 'text-paper/75 hover:text-white'
                }
              >
                {link.label}
              </NavLink>
            ))}
            <AccountLinks
              signedIn={Boolean(session)}
              roles={roles}
              permissions={permissions}
              onSignOut={signOut}
              className="hidden items-center gap-6 md:flex"
            />
          </nav>
          <button
            type="button"
            className="md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open ? (
          <nav className="flex flex-col gap-3 border-t border-white/10 px-4 py-4 md:hidden">
            {links.map((link) => (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>
                {link.label}
              </Link>
            ))}
            <AccountLinks
              signedIn={Boolean(session)}
              roles={roles}
              permissions={permissions}
              onSignOut={signOut}
              onNavigate={() => setOpen(false)}
            />
          </nav>
        ) : null}
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink/70 md:flex-row md:items-center md:justify-between">
          <p>SA Reseller supplies the stock, the warehouse, and the delivery.</p>
          <nav className="flex flex-wrap gap-4">
            <Link to="/contact">Contact</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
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
  className,
}: {
  signedIn: boolean;
  roles: string[];
  permissions: string[];
  onSignOut: () => void;
  onNavigate?: () => void;
  className?: string;
}) {
  if (!signedIn) {
    return (
      <div className={className}>
        <Link to="/sign-in" className="text-paper/75 hover:text-white" onClick={onNavigate}>
          Sign in
        </Link>
        <Link to="/register" className="rounded-full bg-clay px-4 py-2 text-sm font-medium text-white" onClick={onNavigate}>
          Become a reseller
        </Link>
      </div>
    );
  }

  return (
    <div className={className ?? 'flex flex-col gap-3'}>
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
      <button type="button" className="text-left" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}
