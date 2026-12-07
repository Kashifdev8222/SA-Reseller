const fallbacks: Record<string, string> = {
  home: '/catalog/table-lamp.jpg',
  'home-fragrance': '/catalog/cedar-candle.jpg',
  stationery: '/catalog/linen-notebook.jpg',
  kitchen: '/catalog/steel-kettle.jpg',
  textiles: '/catalog/cotton-towels.jpg',
  audio: '/catalog/studio-headphones.jpg',
};

export function categoryCover(slug: string, fromCatalog?: string | null) {
  return fromCatalog || fallbacks[slug] || '/catalog/cotton-tote.jpg';
}
