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

export const warehouseDeskLinks = [
  { to: '/warehouse', label: 'Dashboard', end: true },
  { to: '/warehouse/queue', label: 'Pick, pack and dispatch' },
  { to: '/warehouse/tracking', label: 'Tracking' },
  { to: '/warehouse/stock', label: 'Stock' },
  { to: '/warehouse/reports', label: 'Report' },
];

export const resellerDeskLinks = [
  { to: '/app', label: 'Dashboard', end: true },
  { to: '/catalog', label: 'Products' },
  { to: '/app/orders', label: 'Reserve and pay' },
  { to: '/app/fulfillment', label: 'Send to customer' },
  { to: '/app/statement', label: 'Statement' },
  { to: '/notices', label: 'Notices' },
];

export function DeskNav(_props: { links: { to: string; label: string; end?: boolean }[] }) {
  return null;
}
