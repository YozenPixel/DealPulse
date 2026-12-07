import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from './mailer.service';
import { MailTransportError } from './mail-transport';
import type { MailDispatchBudget } from './mail-dispatch-budget';
import { AlertTokenService } from './alert-token.service';
import { createLogger } from '../common/logger';
import {
  MAX_EMAIL_ATTEMPTS,
  OUTBOX_INTERVAL_MS,
  OUTBOX_LEASE_MS,
} from '../common/constants';

/** What an e-mail says. Signed links are added when it is sent. */
export type OutboxMessage =
  | { kind: 'CONFIRMATION'; productName: string }
  | {
      kind: 'PRICE_ALERT';
      productName: string;
      currentPrice: number;
      targetPrice: number | null;
      /** The alert's `lastNotifiedAt` before this e-mail, restored on failure. */
      previousNotifiedAt: string | null;
    };

const BATCH = 50;
// Conservatively bound attempts by the provider's idempotency window from enqueue time.
const MAX_MESSAGE_AGE_MS = 24 * 60 * 60 * 1000;

type DueEmail = Prisma.OutboxEmailGetPayload<{
  include: { alert: { select: { email: true; emailKey: true } } };
}>;

/**
 * E-mails are written in the same transaction as the decision to send them, then
 * delivered in the background: no request waits for the mail provider, and a
 * stopped process loses nothing. Delivery is "at least once".
 */
export class OutboxService {
  private readonly logger = createLogger('OutboxService');
  private queue: Promise<unknown> = Promise.resolve();
  private timer?: NodeJS.Timeout;
  private busy = false;
  private stopping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly tokens: AlertTokenService,
    private readonly budget?: Pick<MailDispatchBudget, 'reserve'>,
  ) {}

  start() {
    this.timer = setInterval(() => {
      // A long run is not followed by a backlog of waiting ones
      if (this.busy) return;
      this.deliverDue().catch(() =>
        this.logger.error('E-mail delivery interrupted'),
      );
    }, OUTBOX_INTERVAL_MS);
    this.timer.unref();
  }

  async stop() {
    // Finish the e-mail in progress only: the rest stays queued
    this.stopping = true;
    clearInterval(this.timer);
    await this.queue;
  }

  onModuleDestroy() {
    return this.stop();
  }

  async enqueue(
    tx: Prisma.TransactionClient,
    alertId: number,
    { kind, ...payload }: OutboxMessage,
  ) {
    await tx.outboxEmail.create({ data: { kind, alertId, payload } });
  }

  /** Sends what is due. Runs follow each other, never overlap. */
  deliverDue(): Promise<void> {
    const run = this.queue.then(() => this.drain());
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async drain() {
    this.busy = true;
    try {
      await this.sendDue();
    } finally {
      this.busy = false;
    }
  }

  private async sendDue() {
    while (!this.stopping) {
      const due = await this.prisma.outboxEmail.findMany({
        where: { nextAttemptAt: { lte: new Date() } },
        orderBy: { id: 'asc' },
        take: BATCH,
        include: { alert: { select: { email: true, emailKey: true } } },
      });
      for (const email of due) {
        if (this.stopping) return;
        await this.deliver(email);
      }
      if (due.length < BATCH) return;
    }
  }

  private async deliver(email: DueEmail) {
    // Lease the row: another instance reading it now will skip it
    const leaseExpiresAt = new Date(Date.now() + OUTBOX_LEASE_MS);
    const claim = await this.prisma.outboxEmail.updateMany({
      where: { id: email.id, nextAttemptAt: email.nextAttemptAt },
      data: { nextAttemptAt: leaseExpiresAt },
    });
    if (claim.count === 0) return;

    const message = {
      kind: email.kind,
      ...(email.payload as object),
    } as OutboxMessage;

    const expiresAt = email.createdAt.getTime() + MAX_MESSAGE_AGE_MS;
    if (Date.now() >= expiresAt) {
      await this.postpone(email, message, new MailTransportError(false));
      return;
    }

    // A database failure leaves the lease to expire without calling the provider.
    const retryAt = await this.budget?.reserve();
    // A reservation can wait behind another worker; recheck before any send.
    if (Date.now() >= expiresAt) {
      await this.postpone(email, message, new MailTransportError(false));
      return;
    }
    if (retryAt) {
      await this.prisma.outboxEmail.updateMany({
        where: { id: email.id, nextAttemptAt: leaseExpiresAt },
        data: {
          nextAttemptAt: new Date(
            Math.min(
              expiresAt,
              Math.max(retryAt.getTime(), Date.now() + OUTBOX_INTERVAL_MS),
            ),
          ),
        },
      });
      return;
    }

    let subject: string | undefined;
    try {
      subject = await this.send(email, message);
    } catch (error) {
      await this.postpone(email, message, error);
      return;
    }

    await this.finish(email, message, 'SENT', subject);
  }

  /** The subject of a price alert; throws when nothing was sent. */
  private async send(
    { id, alertId, alert, createdAt }: DueEmail,
    message: OutboxMessage,
  ): Promise<string | undefined> {
    const issuedAt = createdAt.getTime();
    const idempotencyKey = `dealpulse/${id}/${issuedAt}`;
    const unsubscribeUrl = this.tokens.link(alertId, 'unsubscribe', issuedAt);

    if (message.kind === 'CONFIRMATION') {
      await this.mailer.sendConfirmationEmail({
        email: alert.email,
        idempotencyKey,
        productName: message.productName,
        confirmUrl: this.tokens.link(alertId, 'confirm', issuedAt),
        unsubscribeUrl,
      });
      return;
    }

    const dispatch = await this.mailer.sendPriceAlertEmail({
      email: alert.email,
      idempotencyKey,
      productName: message.productName,
      currentPrice: message.currentPrice,
      targetPrice: message.targetPrice,
      unsubscribeUrl,
    });
    if (!dispatch.success) throw new Error('The mailer reported a failure');
    return dispatch.subject;
  }

  private async postpone(
    email: DueEmail,
    message: OutboxMessage,
    error: unknown,
  ) {
    const attempts = email.attempts + 1;
    // Error texts of mail providers may quote the address: log the type only
    const reason = error instanceof Error ? error.name : typeof error;
    this.logger.warn(
      `E-mail #${email.id} not sent (${reason}), attempt ${attempts}/${MAX_EMAIL_ATTEMPTS}`,
    );

    if (
      attempts >= MAX_EMAIL_ATTEMPTS ||
      (error instanceof MailTransportError && !error.retryable)
    ) {
      await this.finish(email, message, 'FAILED');
      return;
    }
    await this.prisma.outboxEmail.updateMany({
      where: { id: email.id },
      data: {
        attempts,
        // 1, 4, 9 then 16 minutes
        nextAttemptAt: new Date(Date.now() + attempts ** 2 * 60 * 1000),
      },
    });
  }

  /**
   * Removes the row and, for a price alert, records the outcome. An abandoned
   * alert is released, so a later evaluation tries again.
   */
  private async finish(
    { id, alertId, alert }: DueEmail,
    message: OutboxMessage,
    status: 'SENT' | 'FAILED',
    subject = '[DealPulse] Alerte de prix',
  ) {
    await this.prisma.$transaction(async (tx) => {
      // Unsubscribing takes the same lock: it runs entirely before or after
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${alert.emailKey}))`;
      const removed = await tx.outboxEmail.deleteMany({ where: { id } });
      // Gone already: the owner unsubscribed meanwhile, keep no trace
      if (removed.count === 0 || message.kind !== 'PRICE_ALERT') return;

      await tx.notificationLog.create({
        data: {
          alertId,
          email: alert.email,
          subject,
          message: `Price drop triggered at ${message.currentPrice} EUR (target: ${message.targetPrice ?? 'N/A'} EUR)`,
          status,
        },
      });
      if (status === 'FAILED') {
        await tx.priceAlert.updateMany({
          where: { id: alertId },
          data: {
            lastNotifiedAt: message.previousNotifiedAt
              ? new Date(message.previousNotifiedAt)
              : null,
          },
        });
      }
    });
  }
}
