import { z } from 'zod';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const envSchema = z.object({
  NODE_ENV: z.nativeEnum(Environment).default(Environment.Development),
  PORT: z.coerce.number().finite().default(4000),
  DATABASE_URL: z
    .string()
    .default(
      'postgresql://user:password@localhost:5432/dealpulse?schema=public',
    ),
  CORS_ORIGIN: z.string().optional(),
  ADMIN_API_KEY: z.string().min(16).optional(),
  /** Local development only: opens admin routes when no key is set. */
  ALLOW_OPEN_ADMIN: z.enum(['true', 'false']).optional(),
  /** Host names the API answers to (comma separated, without port). */
  ALLOWED_HOSTS: z.string().optional(),
  /** Signs the confirmation and unsubscribe links. */
  ALERT_TOKEN_SECRET: z.string().min(32).optional(),
  /** Base URL of the frontend, used in those links. */
  FRONTEND_URL: z.string().optional(),
  /** Listening address. Defaults to loopback outside production. */
  HOST: z.string().optional(),
  /** Number of reverse proxies in front of the API (for client IPs). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),
});

export type EnvironmentVariables = z.infer<typeof envSchema>;

/** Rules that make production fail closed instead of starting unprotected. */
function productionErrors(env: EnvironmentVariables): string[] {
  if (env.NODE_ENV !== Environment.Production) return [];
  const errors: string[] = [];
  if (env.ALLOW_OPEN_ADMIN === 'true') {
    errors.push('  - ALLOW_OPEN_ADMIN: forbidden in production');
  }
  for (const name of ['ALERT_TOKEN_SECRET', 'FRONTEND_URL'] as const) {
    if (!env[name]) errors.push(`  - ${name}: required in production`);
  }
  if (!env.ADMIN_API_KEY) {
    errors.push('  - ADMIN_API_KEY: required in production');
  }
  if (!env.CORS_ORIGIN || env.CORS_ORIGIN.includes('*')) {
    errors.push(
      '  - CORS_ORIGIN: list the exact frontend origins in production',
    );
  }
  return errors;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const parsed = envSchema.safeParse(config);
  const messages: string[] = [];

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const prop = issue.path.join('.') || 'config';
      messages.push(
        `  - ${prop}: ${issue.message} (check the value of ${prop})`,
      );
    }
  } else {
    messages.push(...productionErrors(parsed.data));
  }

  if (messages.length > 0) {
    throw new Error(
      `\n❌ Configuration validation failed on startup:\n${messages.join('\n')}\nPlease check your .env file.\n`,
    );
  }

  return (parsed as { success: true; data: EnvironmentVariables }).data;
}
