import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchProductById, fetchProducts } from './product-service';
import { findMockProductDetail, mockProducts } from '@/lib/mock-data';

describe('product-service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns products from API when response is successful', async () => {
    const fakeApiProducts = [
      {
        id: '100',
        name: 'Test Monitor',
        category: 'Displays',
        price: 299,
        trend: -4,
        priceHistory: [{ date: 'Jan', price: 310 }],
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ products: fakeApiProducts }),
      }),
    );

    const result = await fetchProducts();
    expect(result.source).toBe('api');
    expect(result.products).toEqual(fakeApiProducts);
  });

  it('never shows demo data outside development', async () => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Server unreachable')),
    );

    await expect(fetchProducts()).rejects.toThrow('Server unreachable');
    vi.unstubAllEnvs();
  });

  it('applies the search to the demo data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));

    const result = await fetchProducts({ search: 'headphones' });

    expect(result.products.map((product) => product.name)).toEqual([
      'Sony WH-1000XM5',
    ]);
  });

  it('falls back to mockProducts when API is unavailable or throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network error / Server unreachable')),
    );

    const result = await fetchProducts();
    expect(result.source).toBe('mock');
    expect(result.products).toEqual(mockProducts);
  });

  it('filters demo data by category when API is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));

    const result = await fetchProducts({ category: 'Headphones' });
    expect(result.products.map((product) => product.name)).toEqual([
      'Sony WH-1000XM5',
    ]);
  });

  it('fetches product detail with offers from API or falls back to demo detail', async () => {
    const fakeDetail = {
      id: '10',
      name: 'Monitor',
      category: 'Displays',
      price: 299,
      trend: -5,
      priceHistory: [{ date: 'Jan', price: 315 }],
      offers: [
        {
          id: '1',
          merchant: 'Shop A',
          url: null,
          currency: 'EUR',
          price: 299,
          inStock: true,
          lastSeenAt: null,
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => fakeDetail,
      }),
    );

    const apiResult = await fetchProductById('10');
    expect(apiResult.source).toBe('api');
    expect(apiResult.product).toEqual(fakeDetail);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));
    const mockResult = await fetchProductById('1');
    expect(mockResult.source).toBe('mock');
    expect(mockResult.product).toEqual(findMockProductDetail('1'));
  });
});
