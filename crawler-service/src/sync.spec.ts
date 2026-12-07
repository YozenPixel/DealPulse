import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StaleOffer } from '@dealpulse/contracts';
import {
  AliExpressAdapter,
  extractAliExpressProductId,
  signTopRequest,
} from './adapters/aliexpress-adapter';
import type { OfferAdapter } from './adapters/adapter';
import { syncStaleOffers } from './sync';

const sampleOffer: StaleOffer = {
  id: '10',
  productId: '1',
  sku: 'microphones-SHUREMV7P',
  name: 'Shure MV7+ Podcast Microphone',
  category: 'Microphones',
  merchant: 'AliExpress Studio Pro',
  url: 'https://www.aliexpress.com/item/1005001234567890.html',
  priceSelector: null,
  currency: 'EUR',
  lastCheckedAt: null,
};

describe('AliExpressAdapter', () => {
  it('extracts AliExpress product IDs from item URLs', () => {
    assert.equal(
      extractAliExpressProductId(sampleOffer.url),
      '1005001234567890',
    );
    assert.equal(extractAliExpressProductId('https://www.amazon.fr/dp/123'), null);
  });

  it('signs requests deterministically and parses API product data', async () => {
    const signature = signTopRequest({ b: '2', a: '1' }, 'secret');
    assert.equal(signature.length, 64);

    const adapter = new AliExpressAdapter({
      appKey: 'key',
      appSecret: 'secret',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            aliexpress_affiliate_productdetail_get_response: {
              resp_result: {
                result: {
                  products: {
                    product: [
                      {
                        product_title: 'Shure MV7+ Mic',
                        target_sale_price: '239.50',
                        product_main_image_url: 'https://ae01.alicdn.com/mic.jpg',
                      },
                    ],
                  },
                },
              },
            },
          }),
          { status: 200 },
        ),
    });

    assert.equal(adapter.supports(sampleOffer), true);
    const result = await adapter.fetchOffer(sampleOffer);
    assert.deepEqual(result, {
      price: 239.5,
      inStock: true,
      name: 'Shure MV7+ Mic',
      imageUrl: 'https://ae01.alicdn.com/mic.jpg',
    });
  });
});

describe('syncStaleOffers', () => {
  it('ingests successful offer checks and reports failures', async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const offers: StaleOffer[] = [
      sampleOffer,
      { ...sampleOffer, id: '11', merchant: 'Broken Shop', url: 'https://shop.example/404' },
    ];

    const fakeAdapter: OfferAdapter = {
      name: 'fake',
      supports: () => true,
      fetchOffer: async (offer) => {
        if (offer.id === '11') throw new Error('404 Not Found');
        return { price: 245, inStock: true };
      },
    };

    const report = await syncStaleOffers({
      apiUrl: 'http://localhost:4000',
      apiKey: 'test-key-0123456789',
      adapters: [fakeAdapter],
      fetchImpl: async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ url, method, body });

        if (url.includes('/offers/stale')) {
          return new Response(JSON.stringify({ offers }), { status: 200 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });

    assert.deepEqual(report, { checked: 2, ingested: 1, failed: 1 });
    assert.equal(calls.length, 3);
    assert.equal(calls[1].url, 'http://localhost:4000/offers/11/check-failed');
    assert.equal(calls[2].url, 'http://localhost:4000/products/ingest');
  });
});
