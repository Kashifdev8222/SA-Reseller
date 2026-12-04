import { NavLink } from 'react-router-dom';

export const adminDeskLinks = [
  { to: '/admin', label: 'Resellers', end: true },
  { to: '/admin/catalog', label: 'Catalog' },
  { to: '/admin/stock', label: 'Stock' },
  { to: '/admin/delivery', label: 'Delivery' },
  { to: '/admin/adjustments', label: 'Adjustments' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/activity', label: 'Activity' },
];

export const resellerDeskLinks = [
  { to: '/app', label: 'Profile', end: true },
  { to: '/app/orders', label: 'Reservations' },
  { to: '/app/fulfillment', label: 'Fulfillment' },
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
