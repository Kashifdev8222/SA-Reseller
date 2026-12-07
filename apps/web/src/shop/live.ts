import { categories, products } from './platform';

export function useLiveCatalog() {
  return { products, categories: [...categories], live: true, settled: true };
}
