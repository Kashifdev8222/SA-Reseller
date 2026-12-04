import { apiFetch } from './api';
import type { ShopCard } from '../components/ProductCard';

export const defaultCatalogKey = ['catalog', '', '', '', 'newest', '', '', ''] as const;

export function fetchDefaultCatalog() {
  return apiFetch<{ data: ShopCard[]; total: number }>('/catalog/products?limit=24&sort=newest');
}
