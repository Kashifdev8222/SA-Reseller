import { useQueryClient } from '@tanstack/react-query';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '../lib/account';
import { getBrowserSupabase } from '../lib/supabase';
import { Logo } from './Logo';
import { adminDeskLinks, resellerDeskLinks, warehouseDeskLinks, type DeskLink } from './DeskNav';

export function DeskShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAccount();
  const account = me.data?.data;
  const permissions = account?.permissions ?? [];
  const onVendorRoutes = location.pathname === '/app' || location.pathname.startsWith('/app/');
  const ownerOnDispatch = permissions.includes('admin.access') && location.pathname.startsWith('/warehouse/queue');
  const desk = location.pathname.startsWith('/admin') || ownerOnDispatch
    ? 'admin'
    : location.pathname.startsWith('/warehouse')
      ? 'warehouse'
      : 'reseller';
  const links = desk === 'admin' ? adminDeskLinks : desk === 'warehouse' ? warehouseDeskLinks : resellerDeskLinks;
  const title = desk === 'admin' ? 'Owner' : desk === 'warehouse' ? 'Warehouse' : 'Vendor';
  const name = account?.fullName || 'Signed in';
  const business = account?.reseller?.businessName;
  const roleLine = account
    ? [
        permissions.includes('admin.access') ? 'Owner' : null,
        permissions.includes('warehouse.access') && !permissions.includes('admin.access') ? 'Warehouse' : null,
        account.reseller ? `Vendor · ${account.reseller.status}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Checking account';
  const initial = (business || name).slice(0, 1).toUpperCase();

  async function signOut() {
    queryClient.clear();
    await getBrowserSupabase()?.auth.signOut();
    navigate('/');
  }

  if (account && onVendorRoutes && !account.reseller && permissions.includes('admin.access')) {
    return <Navigate to="/admin" replace />;
  }
  if (account && onVendorRoutes && !account.reseller && permissions.includes('warehouse.access')) {
    return <Navigate to="/warehouse" replace />;
  }

  const groups = links.reduce<{ name: string; items: DeskLink[] }[]>((list, link) => {
    const current = list.find((group) => group.name === link.group);
    if (current) current.items.push(link);
    else list.push({ name: link.group, items: [link] });
    return list;
  }, []);

  return (
    <div className="desk min-h-screen bg-[#f3f5f8] text-ink lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {open ? <button type="button" className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={`${open ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'} w-[248px] flex-col border-r border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen`}>
        <div className="flex items-center justify-between border-b border-line px-4 py-4">
          <Logo />
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-mist lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="mx-3 mt-4 rounded-xl bg-mist px-3 py-3">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-ink/40 uppercase">Signed in as</p>
          <p className="mt-1 text-sm font-semibold capitalize">{roleLine}</p>
          <p className="truncate text-xs text-ink/55">{account?.email}</p>
        </div>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.name} className="mt-4 first:mt-0">
              <p className="px-3 text-[11px] font-semibold tracking-[0.14em] text-ink/35 uppercase">{group.name}</p>
              <nav className="mt-1 grid gap-0.5">
                {group.items.map((link) => {
                  const Icon = link.icon;
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.end}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        isActive
                          ? 'flex items-center gap-2.5 rounded-lg bg-[#e8f0fe] px-3 py-2.5 text-sm font-semibold text-pine'
                          : 'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-ink/75 hover:bg-mist'
                      }
                    >
                      <Icon size={16} />
                      {link.label}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
        <div className="grid gap-1 border-t border-line p-3 text-sm">
          {desk !== 'admin' && permissions.includes('admin.access') ? (
            <Link className="rounded-lg px-3 py-2 font-semibold text-pine hover:bg-[#e8f0fe]" to="/admin" onClick={() => setOpen(false)}>
              Open owner desk
            </Link>
          ) : null}
          {desk !== 'warehouse' && permissions.includes('warehouse.access') ? (
            <Link className="rounded-lg px-3 py-2 font-medium hover:bg-mist" to="/warehouse" onClick={() => setOpen(false)}>
              Open warehouse desk
            </Link>
          ) : null}
          {desk !== 'reseller' && account?.reseller ? (
            <Link className="rounded-lg px-3 py-2 font-medium hover:bg-mist" to="/app" onClick={() => setOpen(false)}>
              Open vendor desk
            </Link>
          ) : null}
          <Link className="rounded-lg px-3 py-2 font-medium text-ink/60 hover:bg-mist" to="/" onClick={() => setOpen(false)}>
            Home
          </Link>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="grid h-10 w-10 place-items-center rounded-full border border-line lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu size={18} />
            </button>
            <p className="truncate text-sm font-semibold text-ink/70">{title} desk</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-[16rem] truncate text-sm font-semibold">{business || name}</p>
              <p className="text-xs text-ink/50 capitalize">{roleLine}</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-pine text-sm font-bold text-white">{initial}</span>
            <button type="button" className="rounded-full px-3 py-2 text-sm font-semibold text-ink/60 hover:bg-mist" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </header>
        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
