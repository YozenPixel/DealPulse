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
  CRAWLER_API_KEY: z.string().min(32).optional(),
  API_EXPOSURE: z.enum(['public', 'internal']).optional(),
  ALERT_SIGNUPS_ENABLED: z.enum(['true', 'false']).optional(),
  ALERT_SIGNUP_QUOTA_SECRET: z.string().min(32).optional(),
  /** Local development only: opens admin routes when no key is set. */
  ALLOW_OPEN_ADMIN: z.enum(['true', 'false']).optional(),
  /** Host names the API answers to (comma separated, without port). */
  ALLOWED_HOSTS: z.string().optional(),
  /** Signs the confirmation and unsubscribe links. */
  ALERT_TOKEN_SECRET: z.string().min(32).optional(),
  /** Base URL of the frontend, used in those links. */
  FRONTEND_URL: z.string().optional(),
  MAIL_TRANSPORT: z.enum(['simulation', 'resend']).default('simulation'),
  MAIL_ATTEMPTS_PER_MINUTE: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(10),
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  MAIL_FROM: z.email().optional(),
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
  if (
    env.ALERT_SIGNUPS_ENABLED === 'true' &&
    (!env.ALERT_SIGNUP_QUOTA_SECRET ||
      env.ALERT_SIGNUP_QUOTA_SECRET === env.ALERT_TOKEN_SECRET)
  ) {
    errors.push(
      '  - ALERT_SIGNUP_QUOTA_SECRET: use a separate shared secret for signup quotas',
    );
  }
  if (env.ALLOW_OPEN_ADMIN === 'true') {
    errors.push('  - ALLOW_OPEN_ADMIN: forbidden in production');
  }
  for (const name of ['ALERT_TOKEN_SECRET', 'FRONTEND_URL'] as const) {
    if (!env[name]) errors.push(`  - ${name}: required in production`);
  }
  if (env.API_EXPOSURE === 'internal') {
    if (!env.ADMIN_API_KEY || env.ADMIN_API_KEY.length < 32) {
      errors.push('  - ADMIN_API_KEY: at least 32 characters for internal API');
    }
    if (!env.CRAWLER_API_KEY || env.CRAWLER_API_KEY === env.ADMIN_API_KEY) {
      errors.push(
        '  - CRAWLER_API_KEY: a separate key is required for internal API',
      );
    }
    if (!env.HOST || ['0.0.0.0', '::', '[::]'].includes(env.HOST)) {
      errors.push(
        '  - HOST: explicitly bind the internal API to a non-wildcard address',
      );
    }
  } else if (env.ADMIN_API_KEY || env.CRAWLER_API_KEY) {
    errors.push(
      '  - API_EXPOSURE: do not inject administrative or crawler keys into the public API',
    );
  }
  if (
    !env.ALLOWED_HOSTS ||
    !env.ALLOWED_HOSTS.split(',').every((host) =>
      /^[a-z0-9.-]+$/i.test(host.trim()),
    )
  ) {
    errors.push('  - ALLOWED_HOSTS: list allowed DNS names or IPv4 addresses');
  }
  if (env.MAIL_TRANSPORT !== 'resend') {
    errors.push('  - MAIL_TRANSPORT: resend is required in production');
  }
  if (!env.CORS_ORIGIN || env.CORS_ORIGIN.includes('*')) {
    errors.push(
      '  - CORS_ORIGIN: list the exact frontend origins in production',
    );
  }
  return errors;
}

function mailErrors(env: EnvironmentVariables): string[] {
  if (env.MAIL_TRANSPORT !== 'resend') return [];
  const errors: string[] = [];
  for (const name of [
    'RESEND_API_KEY',
    'MAIL_FROM',
    'ALERT_TOKEN_SECRET',
  ] as const) {
    if (!env[name]) errors.push(`  - ${name}: required for real email`);
  }
  let frontend: URL | undefined;
  try {
    frontend = new URL(env.FRONTEND_URL ?? '');
  } catch {
    // The shared error below keeps the configured value out of the logs.
  }
  if (
    !frontend ||
    frontend.protocol !== 'https:' ||
    frontend.username ||
    frontend.password
  ) {
    errors.push('  - FRONTEND_URL: an HTTPS URL is required for real email');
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
    messages.push(...productionErrors(parsed.data), ...mailErrors(parsed.data));
  }

  if (messages.length > 0) {
    throw new Error(
      `\n❌ Configuration validation failed on startup:\n${messages.join('\n')}\nPlease check your .env file.\n`,
    );
  }

  return (parsed as { success: true; data: EnvironmentVariables }).data;
}
