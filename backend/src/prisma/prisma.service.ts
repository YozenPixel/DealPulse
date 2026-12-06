import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { createLogger } from '../common/logger';

export class PrismaService extends PrismaClient {
  private readonly logger = createLogger('PrismaService');

  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  }

  async connect() {
    await this.$connect();
    await this.assertLimitedRole();
  }

  async disconnect() {
    await this.$disconnect();
  }

  /** A superuser connection turns any API flaw into a server takeover. */
  async assertLimitedRole() {
    let rows: Array<{ rolsuper: boolean }>;
    try {
      rows = await this.$queryRaw`
        SELECT rolsuper FROM pg_roles WHERE rolname = current_user`;
    } catch {
      return; // Unreachable database: the first query will report it
    }
    if (!rows[0]?.rolsuper) return;

    const message =
      'DATABASE_URL uses a PostgreSQL superuser: create a dedicated role (backend/scripts/create-db-role.sql)';
    if (process.env.NODE_ENV === 'production') throw new Error(message);
    this.logger.warn(message);
  }
}
