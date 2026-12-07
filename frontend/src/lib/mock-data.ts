import type { Product, ProductDetail, ProductOffer } from '@dealpulse/contracts';

const demoNow = Date.now();
const demoDate = (daysAgo: number) => new Date(demoNow - daysAgo * 86_400_000).toISOString();

export const mockProducts: Product[] = [
  {
    id: '1',
    name: 'MacBook Pro 14"',
    category: 'Laptops',
    imageUrl: '/images/products/laptop.svg',
    price: 1899,
    trend: -5,
    priceHistory: [
      { date: demoDate(21), price: 2100 },
      { date: demoDate(14), price: 2050 },
      { date: demoDate(7), price: 1950 },
      { date: demoDate(0), price: 1899 },
    ],
  },
  {
    id: '2',
    name: 'Sony WH-1000XM5',
    category: 'Headphones',
    imageUrl: '/images/products/headphones.svg',
    price: 349,
    trend: 2,
    priceHistory: [
      { date: demoDate(21), price: 320 },
      { date: demoDate(14), price: 335 },
      { date: demoDate(7), price: 342 },
      { date: demoDate(0), price: 349 },
    ],
  },
  {
    id: '3',
    name: 'Dell XPS 13',
    category: 'Laptops',
    imageUrl: '/images/products/laptop.svg',
    price: 1199,
    trend: -12,
    priceHistory: [
      { date: demoDate(21), price: 1450 },
      { date: demoDate(14), price: 1380 },
      { date: demoDate(7), price: 1250 },
      { date: demoDate(0), price: 1199 },
    ],
  },
  {
    id: '4',
    name: 'Shure MV7+ Podcast Microphone',
    category: 'Microphones',
    imageUrl: '/images/products/microphone.svg',
    price: 249,
    trend: -17,
    priceHistory: [
      { date: demoDate(21), price: 299 },
      { date: demoDate(14), price: 279 },
      { date: demoDate(7), price: 265 },
      { date: demoDate(0), price: 249 },
    ],
  },
  {
    id: '5',
    name: 'Blue Yeti USB Microphone',
    category: 'Microphones',
    imageUrl: '/images/products/microphone.svg',
    price: 109,
    trend: -22,
    priceHistory: [
      { date: demoDate(21), price: 139 },
      { date: demoDate(14), price: 129 },
      { date: demoDate(7), price: 119 },
      { date: demoDate(0), price: 109 },
    ],
  },
  {
    id: '6',
    name: 'LG UltraGear 27" 4K',
    category: 'Monitors',
    imageUrl: '/images/products/monitor.svg',
    price: 479,
    trend: -13,
    priceHistory: [
      { date: demoDate(21), price: 549 },
      { date: demoDate(14), price: 529 },
      { date: demoDate(7), price: 499 },
      { date: demoDate(0), price: 479 },
    ],
  },
];

const mockOffersByProduct: Record<string, Omit<ProductOffer, 'lastCheckedAt' | 'priceIsFresh'>[]> = {
  '1': [
    {
      id: '101',
      merchant: 'AliExpress Tech Store',
      url: 'https://www.aliexpress.com',
      currency: 'EUR',
      price: 1899,
      inStock: true,
      lastSeenAt: '2026-04-15T09:30:00.000Z',
    },
    {
      id: '102',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 1999,
      inStock: true,
      lastSeenAt: '2026-04-15T08:15:00.000Z',
    },
    {
      id: '103',
      merchant: 'Fnac',
      url: 'https://www.fnac.com',
      currency: 'EUR',
      price: 2049,
      inStock: true,
      lastSeenAt: '2026-04-14T18:00:00.000Z',
    },
  ],
  '2': [
    {
      id: '201',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 349,
      inStock: true,
      lastSeenAt: '2026-04-15T10:00:00.000Z',
    },
    {
      id: '202',
      merchant: 'AliExpress Audio Hub',
      url: 'https://www.aliexpress.com',
      currency: 'EUR',
      price: 365,
      inStock: true,
      lastSeenAt: '2026-04-14T20:00:00.000Z',
    },
  ],
  '3': [
    {
      id: '301',
      merchant: 'AliExpress Direct EU',
      url: 'https://www.aliexpress.com',
      currency: 'EUR',
      price: 1199,
      inStock: true,
      lastSeenAt: '2026-04-15T11:00:00.000Z',
    },
    {
      id: '302',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 1299,
      inStock: true,
      lastSeenAt: '2026-04-15T07:45:00.000Z',
    },
  ],
  '4': [
    {
      id: '401',
      merchant: 'AliExpress Studio Pro',
      url: 'https://www.aliexpress.com',
      currency: 'EUR',
      price: 249,
      inStock: true,
      lastSeenAt: '2026-04-15T11:20:00.000Z',
    },
    {
      id: '402',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 269,
      inStock: true,
      lastSeenAt: '2026-04-15T10:40:00.000Z',
    },
    {
      id: '403',
      merchant: 'Thomann',
      url: 'https://www.thomann.de',
      currency: 'EUR',
      price: 275,
      inStock: true,
      lastSeenAt: '2026-04-15T09:10:00.000Z',
    },
  ],
  '5': [
    {
      id: '501',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 109,
      inStock: true,
      lastSeenAt: '2026-04-15T12:00:00.000Z',
    },
    {
      id: '502',
      merchant: 'AliExpress Creators',
      url: 'https://www.aliexpress.com',
      currency: 'EUR',
      price: 115,
      inStock: true,
      lastSeenAt: '2026-04-15T08:50:00.000Z',
    },
    {
      id: '503',
      merchant: 'Fnac',
      url: 'https://www.fnac.com',
      currency: 'EUR',
      price: 129.99,
      inStock: false,
      lastSeenAt: '2026-04-14T19:30:00.000Z',
    },
  ],
  '6': [
    {
      id: '601',
      merchant: 'Amazon FR',
      url: 'https://www.amazon.fr',
      currency: 'EUR',
      price: 479,
      inStock: true,
      lastSeenAt: '2026-04-15T10:15:00.000Z',
    },
    {
      id: '602',
      merchant: 'Boulanger',
      url: 'https://www.boulanger.com',
      currency: 'EUR',
      price: 519,
      inStock: true,
      lastSeenAt: '2026-04-15T09:00:00.000Z',
    },
  ],
};

export function findMockProductDetail(id: string): ProductDetail | null {
  const product = mockProducts.find((item) => item.id === id);
  if (!product) return null;
  const offers = (mockOffersByProduct[id] ?? []).map((offer) => ({
    ...offer,
    lastSeenAt: offer.lastSeenAt ? demoDate(0) : null,
    lastCheckedAt: offer.lastSeenAt ? demoDate(0) : null,
    priceIsFresh: offer.lastSeenAt !== null,
  }));
  return {
    ...product,
    offers,
    bestOfferId: offers.find((offer) => offer.inStock && offer.price === product.price)?.id ?? null,
  };
}
