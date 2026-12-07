import {
  mapProductDetailToDto,
  mapProductToDto,
  ProductWithPrices,
} from './products.mapper';
import { Decimal } from '@prisma/client/runtime/client';

const product = (
  name: string,
  category: string,
  ...prices: number[]
): ProductWithPrices => ({
  id: 1,
  name,
  sku: 'sku-1',
  category,
  imageUrl: null,
  offers: [
    {
      id: 1,
      productId: 1,
      merchant: 'default',
      url: null,
      priceSelector: null,
      currency: 'EUR',
      inStock: true,
      lastCheckedAt: null,
      lastCheckError: null,
      prices: prices.map((price, month) => ({
        id: month + 1,
        offerId: 1,
        price: new Decimal(price),
        date: new Date(Date.UTC(2026, month, 1)),
      })),
    },
  ],
});

describe('ProductsMapper', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 3, 2));
  });

  afterEach(() => jest.restoreAllMocks());

  it('maps a product and computes a downward trend', () => {
    const dto = mapProductToDto(
      product('MacBook Pro 14"', 'Laptops', 2000, 1800),
      Infinity,
      Date.UTC(2026, 1, 2),
    );

    expect(dto.id).toBe('1');
    expect(dto.name).toBe('MacBook Pro 14"');
    expect(dto.category).toBe('Laptops');
    expect(dto.price).toBe(1800);
    // (1800 - 2000) / 2000 = -10%
    expect(dto.trend).toBe(-10);
    expect(dto.priceHistory).toHaveLength(2);
  });

  it('computes upward trend when prices rise', () => {
    const dto = mapProductToDto(
      product('Sony', 'Headphones', 300, 330),
      Infinity,
      Date.UTC(2026, 1, 2),
    );

    expect(dto.price).toBe(330);
    // (330 - 300) / 300 = +10%
    expect(dto.trend).toBe(10);
  });

  it('keeps the newest points only', () => {
    const dto = mapProductToDto(
      product('Sony', 'Headphones', 100, 200, 150),
      2,
    );

    expect(dto.priceHistory.map((point) => point.price)).toEqual([200, 150]);
    expect(dto.trend).toBe(-25);
  });

  it('handles products with no price history gracefully', () => {
    const dto = mapProductToDto(product('Empty Item', 'General'));

    expect(dto.price).toBeNull();
    expect(dto.trend).toBe(0);
    expect(dto.priceHistory).toHaveLength(0);
  });

  it('maps detailed merchant offers prioritizing in-stock then lowest price', () => {
    const detail = mapProductDetailToDto({
      id: 2,
      name: 'Sony WH-1000XM5',
      sku: 'headphones-XM5',
      category: 'Headphones',
      imageUrl: '/images/products/headphones.svg',
      offers: [
        {
          id: 10,
          productId: 2,
          merchant: 'Store B',
          url: 'https://store-b.example/xm5',
          priceSelector: null,
          currency: 'EUR',
          inStock: true,
          lastCheckedAt: null,
          lastCheckError: null,
          prices: [
            {
              id: 1,
              offerId: 10,
              price: new Decimal(359),
              date: new Date('2026-04-01T00:00:00.000Z'),
            },
          ],
        },
        {
          id: 11,
          productId: 2,
          merchant: 'Store C',
          url: null,
          priceSelector: null,
          currency: 'EUR',
          inStock: true,
          lastCheckedAt: null,
          lastCheckError: null,
          prices: [],
        },
        {
          id: 12,
          productId: 2,
          merchant: 'Store A',
          url: 'https://store-a.example/xm5',
          priceSelector: null,
          currency: 'EUR',
          inStock: true,
          lastCheckedAt: null,
          lastCheckError: null,
          prices: [
            {
              id: 2,
              offerId: 12,
              price: new Decimal(340),
              date: new Date('2026-03-01T00:00:00.000Z'),
            },
            {
              id: 3,
              offerId: 12,
              price: new Decimal(319),
              date: new Date('2026-04-02T00:00:00.000Z'),
            },
          ],
        },
        {
          id: 13,
          productId: 2,
          merchant: 'Store Out',
          url: 'https://store-out.example/xm5',
          priceSelector: null,
          currency: 'EUR',
          inStock: false,
          lastCheckedAt: null,
          lastCheckError: null,
          prices: [
            {
              id: 4,
              offerId: 13,
              price: new Decimal(250),
              date: new Date('2026-04-02T00:00:00.000Z'),
            },
          ],
        },
      ],
    });

    expect(detail.price).toBe(319);
    expect(detail.bestOfferId).toBe('12');
    expect(detail.imageUrl).toBe('/images/products/headphones.svg');
    expect(
      detail.offers.map((offer) => [
        offer.merchant,
        offer.price,
        offer.inStock,
      ]),
    ).toEqual([
      ['Store A', 319, true],
      ['Store B', 359, true],
      ['Store C', null, true],
      ['Store Out', 250, false],
    ]);
    expect(detail.offers[0].lastSeenAt).toBe('2026-04-02T00:00:00.000Z');
  });
});
