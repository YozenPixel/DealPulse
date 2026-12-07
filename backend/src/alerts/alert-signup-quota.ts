import { createHmac } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { MAX_CONFIRMATIONS_PER_HOUR } from '../common/constants';

export class SignupQuotaExceeded extends Error {}

/** Reserve atomically with the alert and its outbox row, or roll everything back. */
export class AlertSignupQuota {
  constructor(private readonly secret: string) {}

  async reserve(tx: Prisma.TransactionClient, address: string, ip: string) {
    const [{ windowStart }] = await tx.$queryRaw<Array<{ windowStart: Date }>>`
      SELECT date_trunc('hour', statement_timestamp() AT TIME ZONE 'UTC') AS "windowStart"`;
    const global = await this.increment(tx, windowStart, 'global', 100);
    await this.increment(tx, windowStart, this.bucket('ip', ip), 10);
    await this.increment(
      tx,
      windowStart,
      this.bucket('mail', address),
      MAX_CONFIRMATIONS_PER_HOUR,
    );
    if (global === 1) {
      // Keep the immediately preceding window to avoid touching in-flight rows.
      const cutoff = new Date(windowStart.getTime() - 3_600_000);
      await tx.$executeRaw`DELETE FROM "AlertSignupQuota" WHERE "windowStart" < ${cutoff}`;
    }
  }

  private bucket(scope: string, value: string) {
    return createHmac('sha256', this.secret)
      .update(`${scope}:${value}`)
      .digest('hex');
  }

  private async increment(
    tx: Prisma.TransactionClient,
    windowStart: Date,
    bucket: string,
    limit: number,
  ) {
    const [row] = await tx.$queryRaw<Array<{ count: number }>>`
      INSERT INTO "AlertSignupQuota" ("windowStart", "bucket", "count")
      VALUES (${windowStart}, ${bucket}, 1)
      ON CONFLICT ("windowStart", "bucket") DO UPDATE
        SET "count" = "AlertSignupQuota"."count" + 1
        WHERE "AlertSignupQuota"."count" < ${limit}
      RETURNING "count"`;
    if (!row) throw new SignupQuotaExceeded();
    return row.count;
  }
}
