import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  Boxes,
  ClipboardList,
  House,
  LayoutDashboard,
  MapPin,
  Package,
  Receipt,
  ScrollText,
  SlidersHorizontal,
  Truck,
  BarChart3,
} from 'lucide-react';

export type DeskLink = {
  to: string;
  label: string;
  end?: boolean;
  group: string;
  icon: LucideIcon;
};

export const adminDeskLinks: DeskLink[] = [
  { to: '/', label: 'Home', end: true, group: 'Overview', icon: House },
  { to: '/admin', label: 'Dashboard', end: true, group: 'Overview', icon: LayoutDashboard },
  { to: '/admin/catalog', label: 'Products', group: 'Catalog', icon: Package },
  { to: '/admin/stock', label: 'Stock', group: 'Catalog', icon: Boxes },
  { to: '/admin/delivery', label: 'Delivery price', group: 'Selling', icon: Truck },
  { to: '/warehouse/queue', label: 'Dispatch', group: 'Selling', icon: ClipboardList },
  { to: '/admin/reports', label: 'Reports', group: 'Records', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity', group: 'Records', icon: ScrollText },
  { to: '/admin/adjustments', label: 'Adjustments', group: 'Records', icon: SlidersHorizontal },
];

export const warehouseDeskLinks: DeskLink[] = [
  { to: '/', label: 'Home', end: true, group: 'Overview', icon: House },
  { to: '/warehouse', label: 'Dashboard', end: true, group: 'Overview', icon: LayoutDashboard },
  { to: '/warehouse/queue', label: 'Pick, pack and dispatch', group: 'Floor', icon: ClipboardList },
  { to: '/warehouse/tracking', label: 'Tracking', group: 'Floor', icon: MapPin },
  { to: '/warehouse/stock', label: 'Stock', group: 'Floor', icon: Boxes },
  { to: '/warehouse/reports', label: 'Report', group: 'Records', icon: BarChart3 },
];

export const resellerDeskLinks: DeskLink[] = [
  { to: '/', label: 'Home', end: true, group: 'Overview', icon: House },
  { to: '/app', label: 'Dashboard', end: true, group: 'Overview', icon: LayoutDashboard },
  { to: '/catalog', label: 'Products', group: 'Orders', icon: Package },
  { to: '/app/orders', label: 'Reserve and pay', group: 'Orders', icon: Boxes },
  { to: '/app/fulfillment', label: 'Send to customer', group: 'Orders', icon: Truck },
  { to: '/app/statement', label: 'Statement', group: 'Account', icon: Receipt },
  { to: '/notices', label: 'Notices', group: 'Account', icon: Bell },
];

export function DeskNav(_props: { links: DeskLink[] }) {
  return null;
}
