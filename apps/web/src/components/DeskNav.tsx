import { NavLink } from 'react-router-dom';

export const adminDeskLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/catalog', label: 'Products' },
  { to: '/admin/stock', label: 'Stock' },
  { to: '/admin/delivery', label: 'Delivery price' },
  { to: '/warehouse/queue', label: 'Dispatch' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/activity', label: 'Activity' },
  { to: '/admin/adjustments', label: 'Adjustments' },
];

export const resellerDeskLinks = [
  { to: '/app', label: 'Dashboard', end: true },
  { to: '/catalog', label: 'Products' },
  { to: '/app/orders', label: 'Reserve and pay' },
  { to: '/app/fulfillment', label: 'Send to customer' },
  { to: '/app/statement', label: 'Statement' },
  { to: '/notices', label: 'Notices' },
];

export function DeskNav({ links }: { links: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav className="mt-6 flex flex-wrap gap-2">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            isActive ? 'btn px-4 py-2 text-sm' : 'btn btn-ghost px-4 py-2 text-sm'
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}
