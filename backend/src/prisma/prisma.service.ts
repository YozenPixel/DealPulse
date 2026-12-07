import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { createLogger } from '../common/logger';

export class PrismaService extends PrismaClient {
  private readonly logger = createLogger('PrismaService');

  constructor(connectionString = process.env.DATABASE_URL) {
    super({
      adapter: new PrismaPg({ connectionString }),
    });
  }

  async connect() {
    await this.$connect();
    await this.assertLimitedRole();
  }

  async disconnect() {
    await this.$disconnect();
  }

  /** Production runtime must not administer PostgreSQL or own application objects. */
  async assertLimitedRole() {
    const production = process.env.NODE_ENV === 'production';
    let role: { elevated: boolean; ddl: boolean } | undefined;
    try {
      [role] = await this.$queryRaw<Array<{ elevated: boolean; ddl: boolean }>>`
        SELECT
          EXISTS (
            SELECT 1 FROM pg_catalog.pg_roles AS r
            WHERE (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
               OR r.rolreplication OR r.rolbypassrls OR left(r.rolname, 3) = 'pg_')
              AND (pg_catalog.pg_has_role(session_user, r.oid, 'MEMBER')
                OR pg_catalog.pg_has_role(current_user, r.oid, 'MEMBER'))
          ) AS elevated,
          (
            pg_catalog.has_database_privilege(session_user, current_database(), 'CREATE')
            OR pg_catalog.has_database_privilege(current_user, current_database(), 'CREATE')
            OR EXISTS (
              SELECT 1 FROM pg_catalog.pg_namespace AS n
              WHERE n.nspname = 'public' AND (
                pg_catalog.has_schema_privilege(session_user, n.oid, 'CREATE')
                OR pg_catalog.has_schema_privilege(current_user, n.oid, 'CREATE')
                OR pg_catalog.pg_has_role(session_user, n.nspowner, 'MEMBER')
                OR pg_catalog.pg_has_role(current_user, n.nspowner, 'MEMBER')
              )
            )
            OR EXISTS (
              SELECT 1 FROM pg_catalog.pg_class AS c
              JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
              WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
                AND (pg_catalog.pg_has_role(session_user, c.relowner, 'MEMBER')
                  OR pg_catalog.pg_has_role(current_user, c.relowner, 'MEMBER'))
            )
          ) AS ddl`;
    } catch {
      // Do not expose SQL, identifiers, or credentials from the driver error.
    }
    if (role?.elevated === false && role.ddl === false) return;
    const message =
      role?.elevated || role?.ddl
        ? 'PostgreSQL runtime role is too privileged; use a dedicated non-owner role'
        : 'PostgreSQL runtime role privileges could not be verified';
    if (production) throw new Error(message);
    this.logger.warn(message);
  }
}
