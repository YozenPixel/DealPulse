import type {
  Product as ProductContract,
  ProductDetail,
  ProductOffer,
} from '@dealpulse/contracts';
import type { Offer, PriceHistory, Product } from '@prisma/client';
import {
  bestPriceSeries,
  isFreshPrice,
  latestReading,
  selectCurrentOffer,
} from './best-price';

export type ProductWithPrices = Product & {
  offers: Array<Offer & { prices: PriceHistory[] }>;
};

/** The product as the web application sees it: its best price over time. */
export function mapProductToDto(
  product: ProductWithPrices,
  maxPoints = Infinity,
  now = Date.now(),
): ProductContract {
  const sorted = bestPriceSeries(product.offers, maxPoints);

  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const price = selectCurrentOffer(product.offers, now)?.price ?? null;

  let trend = 0;
  if (first && latest && Number(first.price) > 0) {
    trend = Math.round(
      ((Number(latest.price) - Number(first.price)) / Number(first.price)) *
        100,
    );
  }

  const priceHistory = sorted.map((entry) => ({
    date: entry.date.toISOString(),
    price: Number(entry.price),
  }));

  return {
    id: String(product.id),
    name: product.name,
    category: product.category,
    imageUrl: product.imageUrl ?? null,
    price,
    trend,
    priceHistory,
  };
}

/** Detailed product view including each merchant's latest offer. */
export function mapProductDetailToDto(
  product: ProductWithPrices,
  maxPoints = Infinity,
  now = Date.now(),
): ProductDetail {
  const base = mapProductToDto(product, maxPoints, now);
  const best = selectCurrentOffer(product.offers, now);
  const bestOfferId = best ? String(best.offerId) : null;
  const offers: ProductOffer[] = product.offers
    .map((offer) => {
      const latest = latestReading(offer.prices);
      return {
        id: String(offer.id),
        merchant: offer.merchant,
        url: offer.url ?? null,
        currency: offer.currency,
        price: latest ? Number(latest.price) : null,
        inStock: offer.inStock,
        lastSeenAt: latest?.date.toISOString() ?? null,
        lastCheckedAt: offer.lastCheckedAt?.toISOString() ?? null,
        priceIsFresh: latest ? isFreshPrice(latest.date, now) : false,
      };
    })
    .sort((a, b) => {
      if (a.id === bestOfferId) return -1;
      if (b.id === bestOfferId) return 1;
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (a.priceIsFresh !== b.priceIsFresh) return a.priceIsFresh ? -1 : 1;
      if (a.price === null && b.price === null) {
        return a.merchant.localeCompare(b.merchant);
      }
      if (a.price === null) return 1;
      if (b.price === null) return -1;
      return a.price - b.price || a.merchant.localeCompare(b.merchant);
    });

  return {
    ...base,
    bestOfferId,
    offers,
  };
}
