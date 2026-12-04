import { useQuery } from '@tanstack/react-query';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { fetchMe } from '../lib/api';
import { useSession } from '../lib/session';
import { getBrowserSupabase } from '../lib/supabase';
import { Logo } from './Logo';
import { adminDeskLinks, resellerDeskLinks, warehouseDeskLinks } from './DeskNav';

export function DeskShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useSession();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, enabled: Boolean(session) });
  const permissions = me.data?.data.permissions ?? [];
  const desk = location.pathname.startsWith('/admin')
    ? 'admin'
    : location.pathname.startsWith('/warehouse')
      ? 'warehouse'
      : 'reseller';
  const links = desk === 'admin' ? adminDeskLinks : desk === 'warehouse' ? warehouseDeskLinks : resellerDeskLinks;
  const title = desk === 'admin' ? 'Owner' : desk === 'warehouse' ? 'Warehouse' : 'Vendor';
  const name = me.data?.data.reseller?.businessName || me.data?.data.fullName || 'Signed in';

  async function signOut() {
    await getBrowserSupabase()?.auth.signOut();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#f3f5f8] text-ink lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {open ? <button type="button" className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={`${open ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'} w-[260px] flex-col border-r border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen`}>
        <div className="flex items-center justify-between border-b border-line px-4 py-4">
          <Logo />
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-mist lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <p className="px-5 pt-5 text-[11px] font-semibold tracking-[0.16em] text-ink/40 uppercase">{title}</p>
        <nav className="mt-2 grid gap-0.5 px-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                isActive
                  ? 'rounded-lg bg-[#e8f0fe] px-3 py-2.5 text-sm font-semibold text-pine'
                  : 'rounded-lg px-3 py-2.5 text-sm font-medium text-ink/75 hover:bg-mist'
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto grid gap-1 border-t border-line p-3 text-sm">
          {desk !== 'admin' && permissions.includes('admin.access') ? (
            <Link className="rounded-lg px-3 py-2 font-medium hover:bg-mist" to="/admin" onClick={() => setOpen(false)}>
              Owner desk
            </Link>
          ) : null}
          {desk !== 'warehouse' && permissions.includes('warehouse.access') ? (
            <Link className="rounded-lg px-3 py-2 font-medium hover:bg-mist" to="/warehouse" onClick={() => setOpen(false)}>
              Warehouse desk
            </Link>
          ) : null}
          {desk !== 'reseller' && me.data?.data.reseller ? (
            <Link className="rounded-lg px-3 py-2 font-medium hover:bg-mist" to="/app" onClick={() => setOpen(false)}>
              Vendor desk
            </Link>
          ) : null}
          <Link className="rounded-lg px-3 py-2 font-medium text-ink/60 hover:bg-mist" to="/" onClick={() => setOpen(false)}>
            View the shop
          </Link>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 lg:px-8">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-line lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu size={18} />
          </button>
          <p className="min-w-0 truncate text-sm font-semibold">{name}</p>
          <button type="button" className="rounded-full px-3 py-2 text-sm font-semibold text-ink/60 hover:bg-mist" onClick={() => void signOut()}>
            Sign out
          </button>
        </header>
        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
