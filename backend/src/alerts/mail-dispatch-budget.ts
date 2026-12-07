import type { PrismaService } from '../prisma/prisma.service';

export class MailDispatchBudget {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attemptsPerMinute: number,
  ) {}

  /** Null grants one attempt. Otherwise return the next eligible time. */
  async reserve(): Promise<Date | null> {
    const [row] = await this.prisma.$queryRaw<
      Array<{ granted: boolean; retryAt: Date }>
    >`
      WITH bucket AS (
        SELECT date_trunc('minute', statement_timestamp() AT TIME ZONE 'UTC') AS start
      ), reservation AS (
        INSERT INTO public."MailDispatchBudget" AS budget ("id", "windowStart", "count")
        SELECT 1, start, 1 FROM bucket
        ON CONFLICT ("id") DO UPDATE
          SET "windowStart" = EXCLUDED."windowStart",
              "count" = CASE WHEN budget."windowStart" < EXCLUDED."windowStart"
                             THEN 1 ELSE budget."count" + 1 END
        WHERE budget."windowStart" < EXCLUDED."windowStart"
           OR (budget."windowStart" = EXCLUDED."windowStart" AND budget."count" < ${this.attemptsPerMinute})
        RETURNING 1
      )
      SELECT EXISTS (SELECT 1 FROM reservation) AS granted,
             start + interval '1 minute' AS "retryAt" FROM bucket`;
    if (!row) throw new Error('Mail dispatch budget is unavailable');
    return row.granted ? null : row.retryAt;
  }
}
