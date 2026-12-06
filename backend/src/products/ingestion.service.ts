import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AlertEvaluationService } from '../alerts/alert-evaluation.service';
import { ProductsService } from './products.service';
import type { IngestItemInput } from './products.schemas';
import { categoryFromSku } from './category';
import { DEFAULT_MERCHANT } from '../common/constants';
import { NotFoundError } from '../common/errors';
import { createLogger } from '../common/logger';

export interface IngestionResult {
  processed: number;
  productsCreated: number;
  pricesRecorded: number;
  alertsTriggered: number;
  /** `false` when the prices were saved but the alerts could not be checked. */
  alertsEvaluated: boolean;
}

/**
 * Every batch locks the rows in the same order, so two of them cannot wait for
 * each other. The sort is stable: repeated readings keep their order.
 */
function lockOrder(items: IngestItemInput[]) {
  const key = ({ sku, merchant = DEFAULT_MERCHANT }: IngestItemInput) =>
    JSON.stringify([sku, merchant]);
  return [...items].sort((a, b) => key(a).localeCompare(key(b)));
}

export class IngestionService {
  private readonly logger = createLogger('IngestionService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertEvaluationService,
    private readonly productsService: ProductsService,
  ) {}

  async recordPrice(
    productId: number,
    price: number,
    merchant: string = DEFAULT_MERCHANT,
    inStock = true,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError(`Product #${productId} not found`);
    }

    await this.adoptDefaultOffer(this.prisma, productId, merchant);
    const now = new Date();
    const offer = await this.prisma.offer.upsert({
      where: { productId_merchant: { productId, merchant } },
      create: {
        productId,
        merchant,
        inStock,
        lastCheckedAt: now,
        lastCheckError: null,
      },
      update: {
        inStock,
        lastCheckedAt: now,
        lastCheckError: null,
      },
    });
    const record = await this.prisma.priceHistory.create({
      data: { offerId: offer.id, price },
    });

    this.productsService.invalidateCache();
    const alerts = await this.evaluateAlerts([productId]);

    this.logger.log(
      `Recorded price ${price} for product #${productId}. Alerts triggered: ${alerts.alertsTriggered}`,
    );

    return {
      priceHistoryId: record.id,
      productId,
      price: Number(record.price),
      date: record.date,
      ...alerts,
    };
  }

  /**
   * Prices recorded without a merchant belong to the first one that is named.
   * Kept apart, their last value would stay the "best price" for a month.
   */
  private async adoptDefaultOffer(
    db: Prisma.TransactionClient,
    productId: number,
    merchant: string,
  ) {
    if (merchant === DEFAULT_MERCHANT) return;

    await db.offer.updateMany({
      where: {
        productId,
        merchant: DEFAULT_MERCHANT,
        // Only while no merchant has been named for this product
        product: { offers: { every: { merchant: DEFAULT_MERCHANT } } },
      },
      data: { merchant },
    });
  }

  /**
   * The prices are already saved: a failure here must not make the caller send
   * them again. The next evaluation picks the alerts up.
   */
  private async evaluateAlerts(productIds: number[]) {
    try {
      const check = await this.alerts.checkAlerts(productIds);
      return {
        alertsTriggered: check.triggeredCount,
        alertsEvaluated: true,
      };
    } catch (error) {
      this.logger.error(
        'Prices saved, but the alert evaluation failed',
        error instanceof Error ? error.stack : String(error),
      );
      return { alertsTriggered: 0, alertsEvaluated: false };
    }
  }

  async ingestBatch(items: IngestItemInput[]): Promise<IngestionResult> {
    const checkedAt = new Date();
    // All or nothing: a failing item leaves no half-applied batch
    const written = await this.prisma.$transaction(
      async (tx) => {
        let productsCreated = 0;
        const productIds = new Set<number>();

        for (const item of lockOrder(items)) {
          let product = await tx.product.findUnique({
            where: { sku: item.sku },
          });
          if (!product) {
            // Upsert: a concurrent batch may create the same product
            product = await tx.product.upsert({
              where: { sku: item.sku },
              create: {
                sku: item.sku,
                name: item.name,
                category: item.category ?? categoryFromSku(item.sku),
                imageUrl: item.imageUrl,
              },
              update: { sku: item.sku },
            });
            productsCreated++;
          } else {
            const updates: Prisma.ProductUpdateInput = {};
            if (item.category && item.category !== product.category) {
              updates.category = item.category;
            }
            if (item.imageUrl && item.imageUrl !== product.imageUrl) {
              updates.imageUrl = item.imageUrl;
            }
            if (Object.keys(updates).length > 0) {
              await tx.product.update({
                where: { id: product.id },
                data: updates,
              });
            }
          }

          const merchant = item.merchant ?? DEFAULT_MERCHANT;
          await this.adoptDefaultOffer(tx, product.id, merchant);
          const date = item.date ? new Date(item.date) : checkedAt;

          // Fields the item does not carry keep their stored value
          const source = {
            url: item.url,
            priceSelector: item.priceSelector,
            currency: item.currency,
          };
          const offer = await tx.offer.upsert({
            where: {
              productId_merchant: { productId: product.id, merchant },
            },
            create: {
              productId: product.id,
              merchant,
              ...source,
              inStock: item.inStock ?? true,
              lastCheckedAt: date,
            },
            update: { merchant, ...source },
          });

          // The same dated reading sent again corrects it instead of adding one
          await tx.offer.updateMany({
            where: {
              id: offer.id,
              prices: { none: { date: { gte: date } } },
              OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lte: date } }],
            },
            data: {
              inStock: item.inStock,
              lastCheckedAt: date,
              lastCheckError: null,
            },
          });
          await tx.priceHistory.upsert({
            where: { offerId_date: { offerId: offer.id, date } },
            create: { offerId: offer.id, price: item.price, date },
            update: { price: item.price },
          });
          productIds.add(product.id);
        }

        return { productsCreated, productIds };
      },
      { timeout: 30_000 },
    );

    this.productsService.invalidateCache();

    // One evaluation for the whole batch
    const alerts = await this.evaluateAlerts([...written.productIds]);

    this.logger.log(
      `Batch ingestion completed: ${items.length} items, ${written.productsCreated} products created.`,
    );

    return {
      processed: items.length,
      productsCreated: written.productsCreated,
      pricesRecorded: items.length,
      ...alerts,
    };
  }
}
