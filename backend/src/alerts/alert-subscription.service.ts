import type { AlertResponse } from '@dealpulse/contracts';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateAlertInput } from './alerts.schemas';
import { OutboxService } from './outbox.service';
import { BadRequestError, NotFoundError } from '../common/errors';
import { createLogger } from '../common/logger';
import {
  MAX_ACTIVE_ALERTS_PER_EMAIL,
  MAX_CONFIRMATIONS_PER_HOUR,
  PENDING_ALERT_TTL_MS,
} from '../common/constants';
import { emailKey } from '../common/utils/email-key';
import { AlertTokenService } from './alert-token.service';
import { AlertSignupQuota, SignupQuotaExceeded } from './alert-signup-quota';

const GENERAL_ALERT_NAME = 'DealPulse watchlist';

/** What the owner of an address can do: request, confirm, unsubscribe. */
export class AlertSubscriptionService {
  private readonly logger = createLogger('AlertSubscriptionService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly tokens: AlertTokenService,
    private readonly quota?: AlertSignupQuota,
  ) {}

  /**
   * Public endpoint. The alert stays pending until the owner of the address
   * confirms it. The answer is always the same, so it reveals nothing about an
   * e-mail address.
   */
  async create(
    createAlertDto: CreateAlertInput,
    clientIp = 'unknown',
  ): Promise<AlertResponse> {
    const { email } = createAlertDto;
    const productId =
      createAlertDto.productId === 'general'
        ? null
        : Number(createAlertDto.productId);
    // A general alert has no target: it would only create duplicates
    const targetPrice =
      productId === null ? null : (createAlertDto.targetPrice ?? null);
    const response = {
      ok: true,
      message: 'Check your inbox to confirm your alert.',
    };

    // Never trust a client-supplied name: it ends up in outgoing e-mails
    let productName = GENERAL_ALERT_NAME;
    if (productId !== null) {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        select: { name: true },
      });
      if (!product) {
        throw new NotFoundError(`Product #${productId} not found`);
      }
      productName = product.name;
    }

    try {
      await this.registerPending(
        {
          email,
          emailKey: emailKey(email),
          productId,
          productName,
          targetPrice,
        },
        clientIp,
      );
    } catch (error) {
      if (!(error instanceof SignupQuotaExceeded)) throw error;
    }

    return response;
  }

  /** Stores the pending alert and queues its confirmation, when one is due. */
  private registerPending(
    data: {
      email: string;
      emailKey: string;
      productId: number | null;
      productName: string;
      targetPrice: number | null;
    },
    clientIp: string,
  ) {
    const { emailKey: key, productId, targetPrice } = data;

    // The advisory lock serialises requests for one mailbox, so concurrent
    // calls cannot pass the duplicate and quota checks together
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const now = Date.now();
      const hourAgo = new Date(now - 60 * 60 * 1000);

      await tx.priceAlert.deleteMany({
        where: {
          emailKey: key,
          confirmedAt: null,
          createdAt: { lt: new Date(now - PENDING_ALERT_TTL_MS) },
        },
      });

      const existing = await tx.priceAlert.findFirst({
        where: { emailKey: key, productId, targetPrice },
      });
      // Already confirmed, or a link was sent moments ago
      if (existing && (existing.confirmedAt || existing.createdAt > hourAgo)) {
        return;
      }

      const recent = await tx.priceAlert.count({
        where: {
          emailKey: key,
          confirmedAt: null,
          createdAt: { gt: hourAgo },
        },
      });
      const confirmed = await tx.priceAlert.count({
        where: { emailKey: key, confirmedAt: { not: null } },
      });
      if (
        recent >= MAX_CONFIRMATIONS_PER_HOUR ||
        confirmed >= MAX_ACTIVE_ALERTS_PER_EMAIL
      ) {
        this.logger.warn('Alert limit reached');
        return;
      }

      await this.quota?.reserve(tx, key, clientIp);
      // An old unanswered request gets a fresh link
      const alert = existing
        ? await tx.priceAlert.update({
            where: { id: existing.id },
            data: { createdAt: new Date(now) },
          })
        : await tx.priceAlert.create({ data });
      await this.outbox.enqueue(tx, alert.id, {
        kind: 'CONFIRMATION',
        productName: data.productName,
      });
    });
  }

  async confirm(token: string): Promise<AlertResponse> {
    const id = this.tokens.verify(token, 'confirm');
    const invalid = new BadRequestError('Invalid or expired link');
    if (id === null) throw invalid;

    await this.prisma.$transaction(async (tx) => {
      const alert = await tx.priceAlert.findUnique({ where: { id } });
      if (!alert) throw invalid;
      if (alert.confirmedAt) return;

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${alert.emailKey}))`;
      const confirmed = await tx.priceAlert.count({
        where: { emailKey: alert.emailKey, confirmedAt: { not: null } },
      });
      if (confirmed >= MAX_ACTIVE_ALERTS_PER_EMAIL) {
        throw new BadRequestError('Alert limit reached');
      }
      await tx.priceAlert.update({
        where: { id },
        data: { confirmedAt: new Date() },
      });
    });

    return { ok: true, message: 'Your alert is now active.' };
  }

  /** Removes every alert of the mailbox, with its notification history. */
  async unsubscribe(token: string): Promise<AlertResponse> {
    const id = this.tokens.verify(token, 'unsubscribe');
    if (id === null) throw new BadRequestError('Invalid link');

    await this.prisma.$transaction(async (tx) => {
      const alert = await tx.priceAlert.findUnique({ where: { id } });
      if (!alert) return;

      // No e-mail of this mailbox can be recorded between the two deletions
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${alert.emailKey}))`;
      const mailbox = { emailKey: alert.emailKey };
      const addresses = await tx.priceAlert.findMany({
        where: mailbox,
        select: { email: true },
      });
      await tx.notificationLog.deleteMany({
        where: { email: { in: addresses.map((a) => a.email) } },
      });
      await tx.priceAlert.deleteMany({ where: mailbox });
    });

    return { ok: true, message: 'You will receive no further alerts.' };
  }
}
