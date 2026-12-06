import type { Pagination, StaleOffer } from '@dealpulse/contracts';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_LIST_PRICE_POINTS, MAX_PRICE_POINTS } from '../common/constants';
import { NotFoundError } from '../common/errors';
import { stripControlChars } from '../common/utils/sanitize';
import { productsWithRecentPrices } from './best-price';
import type { ProductWithPrices } from './products.mapper';
import type { FindProductsQueryInput } from './products.schemas';

export interface PaginatedProductsResult {
  data: ProductWithPrices[];
  pagination: Pagination;
}

export class ProductsService {
  private cache = new Map<
    string,
    { data: PaginatedProductsResult; timestamp: number }
  >();
  private readonly ttl = 30000; // 30 seconds cache
  private readonly maxEntries = 20;

  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    query: FindProductsQueryInput = {},
  ): Promise<PaginatedProductsResult> {
    const { page = 1, limit = 20, search, category } = query;

    // JSON keeps the fields distinct, whatever characters they contain
    const cacheKey = JSON.stringify([page, limit, search, category]);
    const now = Date.now();
    const cached = this.cache.get(cacheKey);

    if (cached && now - cached.timestamp < this.ttl) {
      return cached.data;
    }

    const where: Prisma.ProductWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.category = { equals: category, mode: 'insensitive' };
    }

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: { offers: true },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // Newest points only, so responses stay bounded
    const data = await productsWithRecentPrices(
      this.prisma,
      products,
      MAX_LIST_PRICE_POINTS,
    );

    const result: PaginatedProductsResult = {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };

    // Free-text queries are unbounded: they are never kept in memory
    if (!search && !category) this.remember(cacheKey, result, now);
    return result;
  }

  async findOne(id: number): Promise<ProductWithPrices | null> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { offers: true },
    });
    if (!product) return null;

    const [result] = await productsWithRecentPrices(
      this.prisma,
      [product],
      MAX_PRICE_POINTS,
    );
    return result;
  }

  /**
   * Lists offers that have a trackable URL, prioritizing products with active
   * confirmed alerts and oldest `lastCheckedAt`.
   */
  async findStaleOffers(limit = 50): Promise<StaleOffer[]> {
    const candidates = await this.prisma.offer.findMany({
      where: { url: { not: null } },
      include: { product: true },
      orderBy: [
        { lastCheckedAt: { sort: 'asc', nulls: 'first' } },
        { id: 'asc' },
      ],
      take: Math.min(limit * 3, 300),
    });

    if (candidates.length === 0) return [];

    const productIds = Array.from(new Set(candidates.map((o) => o.productId)));
    const alerted = await this.prisma.priceAlert.findMany({
      where: {
        productId: { in: productIds },
        confirmedAt: { not: null },
      },
      select: { productId: true },
    });
    const alertedSet = new Set(
      alerted.map((a) => a.productId).filter((id): id is number => id !== null),
    );

    const ordered = [...candidates].sort((a, b) => {
      const aAlert = alertedSet.has(a.productId) ? 0 : 1;
      const bAlert = alertedSet.has(b.productId) ? 0 : 1;
      return aAlert - bAlert;
    });

    return ordered.slice(0, limit).map((offer) => ({
      id: String(offer.id),
      productId: String(offer.productId),
      sku: offer.product.sku,
      name: offer.product.name,
      category: offer.product.category,
      merchant: offer.merchant,
      url: offer.url!,
      priceSelector: offer.priceSelector ?? null,
      currency: offer.currency,
      lastCheckedAt: offer.lastCheckedAt
        ? offer.lastCheckedAt.toISOString()
        : null,
    }));
  }

  async recordOfferCheckFailure(offerId: number, errorMessage: string) {
    const sanitized = stripControlChars(errorMessage).slice(0, 300);
    const updated = await this.prisma.offer.updateMany({
      where: { id: offerId },
      data: {
        lastCheckedAt: new Date(),
        lastCheckError: sanitized || 'Unknown check error',
      },
    });
    if (updated.count === 0) {
      throw new NotFoundError(`Offer #${offerId} not found`);
    }
    return { ok: true };
  }

  private remember(key: string, data: PaginatedProductsResult, now: number) {
    for (const [oldKey, entry] of this.cache) {
      if (now - entry.timestamp >= this.ttl) this.cache.delete(oldKey);
    }
    if (this.cache.size >= this.maxEntries) {
      // Map keeps insertion order: drop the oldest entry
      const [oldest] = this.cache.keys();
      this.cache.delete(oldest);
    }
    this.cache.set(key, { data, timestamp: now });
  }

  invalidateCache() {
    this.cache.clear();
  }
}
