import { PrismaService } from '../prisma/prisma.service';
import { OutboxService } from './outbox.service';
import { createLogger } from '../common/logger';
import {
  MAX_LIST_PRICE_POINTS,
  NOTIFICATION_RETENTION_MS,
  PENDING_ALERT_TTL_MS,
} from '../common/constants';
import {
  bestPriceSeries,
  currentDrop,
  PricePointAt,
  selectCurrentOffer,
  productsWithRecentPrices,
  withRecentPrices,
} from '../products/best-price';

export interface AlertCheckResult {
  totalEvaluated: number;
  triggeredCount: number;
  triggeredAlerts: Array<{
    alertId: number;
    email: string;
    productName: string;
    targetPrice: number | null;
    currentPrice: number;
  }>;
}

interface PriceMatch {
  price: number;
  /** Set for general alerts, which are not tied to one product. */
  productName?: string;
}

type ProductDrop = PricePointAt & { productName: string };
type ProductPrices = { series: PricePointAt[]; current: PricePointAt | null };

type DueAlert = Awaited<
  ReturnType<PrismaService['priceAlert']['findMany']>
>[number];

/** Products read per round trip when looking for the newest drop. */
const PRODUCT_BATCH = 500;
/** Alerts loaded per database round trip. */
const EVALUATION_BATCH = 500;
/** Minimum delay between two notifications for the same alert. */
const NOTIFICATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** Decides which alerts fire, and notifies their owners. */
export class AlertEvaluationService {
  private readonly logger = createLogger('AlertEvaluationService');
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * Evaluates active alerts:
   * - product alert with a target: current price <= target;
   * - product alert without a target: the latest price is a new drop;
   * - general alert (no product): any product has a new drop.
   * A "new drop" is lower than the previous price and more recent than the
   * alert creation or its last notification.
   * Evaluations run one at a time, so concurrent calls cannot notify twice.
   */
  checkAlerts(productIds?: number[]): Promise<AlertCheckResult> {
    const run = this.queue.then(() => this.evaluate(productIds));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async evaluate(productIds?: number[]): Promise<AlertCheckResult> {
    const now = Date.now();
    const cutoff = new Date(now - NOTIFICATION_COOLDOWN_MS);
    const result: AlertCheckResult = {
      totalEvaluated: 0,
      triggeredCount: 0,
      triggeredAlerts: [],
    };
    // Each product's prices are read once per run
    const prices = new Map<number, Promise<ProductPrices>>();
    let newestDrop: Promise<ProductDrop | null> | undefined;
    let cursor = 0;
    await this.purgeExpired();

    for (;;) {
      const alerts = await this.prisma.priceAlert.findMany({
        where: {
          confirmedAt: { not: null },
          id: { gt: cursor },
          AND: [
            {
              OR: [
                { lastNotifiedAt: null },
                { lastNotifiedAt: { lte: cutoff } },
              ],
            },
            productIds
              ? {
                  OR: [{ productId: { in: productIds } }, { productId: null }],
                }
              : {},
          ],
        },
        orderBy: { id: 'asc' },
        take: EVALUATION_BATCH,
      });
      result.totalEvaluated += alerts.length;

      for (const alert of alerts) {
        if (alert.lastNotifiedAt && alert.lastNotifiedAt > cutoff) continue;

        const since =
          alert.lastNotifiedAt ?? alert.confirmedAt ?? alert.createdAt;
        let match: PriceMatch | null | undefined;
        if (alert.productId === null) {
          // An alert fires on any drop newer than its last news: if one
          // exists, the newest drop is one
          newestDrop ??= this.findNewestDrop(now, productIds);
          const drop = await newestDrop;
          match = drop && drop.date > since ? drop : null;
        } else {
          let series = prices.get(alert.productId);
          if (!series) {
            series = this.priceSeries(alert.productId, now);
            prices.set(alert.productId, series);
          }
          match = this.matchProductAlert(alert, await series, since, now);
        }

        if (match) await this.notify(alert, match, result);
      }

      if (alerts.length < EVALUATION_BATCH) break;
      cursor = alerts[alerts.length - 1].id;
    }

    this.logger.log(
      `Alert evaluation complete: ${result.totalEvaluated} evaluated, ${result.triggeredCount} triggered.`,
    );

    return result;
  }

  /** Personal data is not kept longer than needed. */
  private async purgeExpired() {
    const now = Date.now();
    await this.prisma.notificationLog.deleteMany({
      where: { sentAt: { lt: new Date(now - NOTIFICATION_RETENTION_MS) } },
    });
    await this.prisma.priceAlert.deleteMany({
      where: {
        confirmedAt: null,
        createdAt: { lt: new Date(now - PENDING_ALERT_TTL_MS) },
      },
    });
  }

  /** Queues the e-mail; the claim and the queued row are written together. */
  private async notify(
    alert: DueAlert,
    match: PriceMatch,
    result: AlertCheckResult,
  ) {
    const productName = match.productName ?? alert.productName;
    const targetPrice =
      alert.productId !== null && alert.targetPrice
        ? Number(alert.targetPrice)
        : null;

    const queued = await this.prisma.$transaction(async (tx) => {
      // Serialises the decision for one mailbox, across API instances
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${alert.emailKey}))`;

      // One e-mail per mailbox and subject per period, whatever the alert count
      const alreadyTold = await tx.priceAlert.findFirst({
        where: {
          emailKey: alert.emailKey,
          productId: alert.productId,
          id: { not: alert.id },
          lastNotifiedAt: {
            gt: new Date(Date.now() - NOTIFICATION_COOLDOWN_MS),
          },
        },
        select: { id: true },
      });
      if (alreadyTold) return false;

      // Claim first: only the caller that moves lastNotifiedAt may queue
      const claim = await tx.priceAlert.updateMany({
        where: { id: alert.id, lastNotifiedAt: alert.lastNotifiedAt },
        data: { lastNotifiedAt: new Date() },
      });
      if (claim.count === 0) return false;

      await this.outbox.enqueue(tx, alert.id, {
        kind: 'PRICE_ALERT',
        productName,
        currentPrice: match.price,
        targetPrice,
        previousNotifiedAt: alert.lastNotifiedAt?.toISOString() ?? null,
      });
      return true;
    });
    if (!queued) return;

    result.triggeredCount++;
    result.triggeredAlerts.push({
      alertId: alert.id,
      email: alert.email,
      productName,
      targetPrice,
      currentPrice: match.price,
    });
  }

  private async priceSeries(
    productId: number,
    now: number,
  ): Promise<ProductPrices> {
    const offers = await this.prisma.offer.findMany({ where: { productId } });
    const priced = await withRecentPrices(
      this.prisma,
      offers,
      MAX_LIST_PRICE_POINTS,
    );
    return {
      series: bestPriceSeries(priced, MAX_LIST_PRICE_POINTS),
      current: selectCurrentOffer(priced, now),
    };
  }

  private matchProductAlert(
    alert: { targetPrice: unknown },
    { series, current }: ProductPrices,
    since: Date,
    now: number,
  ): PriceMatch | null {
    if (!current) return null;

    if (alert.targetPrice !== null) {
      return current.price <= Number(alert.targetPrice)
        ? { price: current.price }
        : null;
    }

    const drop = currentDrop(series, current, now);
    return drop && drop.date > since ? { price: drop.price } : null;
  }

  /** The most recent price drop of the catalogue, read in bounded batches. */
  private async findNewestDrop(now: number, productIds?: number[]) {
    let newest: ProductDrop | null = null;
    let cursor = 0;

    for (;;) {
      const products = await this.prisma.product.findMany({
        where: {
          id: { gt: cursor, ...(productIds ? { in: productIds } : {}) },
        },
        orderBy: { id: 'asc' },
        take: PRODUCT_BATCH,
        include: { offers: true },
      });
      const priced = await productsWithRecentPrices(
        this.prisma,
        products,
        MAX_LIST_PRICE_POINTS,
      );
      for (const { name, offers } of priced) {
        const drop = currentDrop(
          bestPriceSeries(offers, MAX_LIST_PRICE_POINTS),
          selectCurrentOffer(offers, now),
          now,
        );
        if (drop && (!newest || drop.date > newest.date)) {
          newest = { productName: name, ...drop };
        }
      }

      if (products.length < PRODUCT_BATCH) return newest;
      cursor = products[products.length - 1].id;
    }
  }
}
