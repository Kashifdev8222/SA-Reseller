import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

export function useRecords<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: ['records', path],
    queryFn: () => apiFetch<{ data: T }>(path).then((body) => body.data),
    enabled,
    staleTime: 15_000,
  });
}

export function titleStatus(value: string) {
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function ukDate(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export type ReservationRow = {
  id: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  quantity: number;
  wholesalePriceMinor: number;
  grossMinor: number;
  sku: string;
  productName: string;
  productSlug?: string;
  imagePath?: string | null;
};

export type PurchaseRow = {
  id: string;
  status: string;
  createdAt: string;
  grossMinor: number;
  quantity: number;
  productName: string;
};

export type FulfillmentRow = {
  id: string;
  resellerOrderReference: string;
  status: string;
  createdAt: string;
  deliveryGrossMinor: number | null;
  recipientName: string;
  city: string;
  postalCode: string;
  items: { quantity: number; productName: string }[];
};

export type ResellerRow = {
  id: string;
  status: string;
  businessName: string;
  contactName: string;
  fullName?: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  companyNumber?: string | null;
  addressLine1?: string;
  city?: string;
  postalCode?: string;
  createdAt?: string;
};

export type BalanceRow = {
  id: string;
  warehouseId: string;
  variantId: string | null;
  sku: string;
  productName: string;
  warehouseName: string;
  onHand: number;
  reserved: number;
  allocated: number;
  available: number;
};

export type AllocationRow = {
  id: string;
  variantId: string;
  warehouseId: string;
  sku: string;
  productName: string;
  status: string;
  quantityAllocated: number;
  quantityCommitted: number;
  quantityFulfilled: number;
  quantityRemaining: number;
};

export type AdminReport = {
  stockOnHand: number;
  openReservations: number;
  purchasesAwaitingPayment: number;
  purchasesConfirmed: number;
  fulfillmentByStatus: Record<string, number>;
  recordedRevenueMinor: number;
};

export type ResellerReport = {
  openAllocations: number;
  openFulfillments: number;
  amountDueMinor: number;
};
