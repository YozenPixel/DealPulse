import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { routePath } from 'hono/route';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { AlertEvaluationService } from './alerts/alert-evaluation.service';
import { AlertHistoryService } from './alerts/alert-history.service';
import { AlertSubscriptionService } from './alerts/alert-subscription.service';
import { AlertSignupQuota } from './alerts/alert-signup-quota';
import { AlertTokenService } from './alerts/alert-token.service';
import { MailerService } from './alerts/mailer.service';
import { OutboxService } from './alerts/outbox.service';
import { MailDispatchBudget } from './alerts/mail-dispatch-budget';
import { ResendMailTransport } from './alerts/resend-mail-transport';
import {
  Environment,
  type EnvironmentVariables,
} from './common/config/env.validation';
import {
  AppError,
  MisdirectedRequestError,
  UnsupportedMediaTypeError,
} from './common/errors';
import { rateLimit } from './common/http/rate-limit';
import { requireConfiguredKey } from './common/guards/api-key.guard';
import { createLogger } from './common/logger';
import { redactEmails } from './common/utils/sanitize';
import { PrismaService } from './prisma/prisma.service';
import { IngestionService } from './products/ingestion.service';
import { ProductsService } from './products/products.service';
import { createAlertsRoutes } from './routes/alerts.routes';
import { createProductsRoutes } from './routes/products.routes';

const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

function allowedHosts(env: EnvironmentVariables): string[] | undefined {
  if (env.ALLOWED_HOSTS) {
    return env.ALLOWED_HOSTS.split(',').map((h) => h.trim().toLowerCase());
  }
  const local =
    !env.HOST || ['localhost', '127.0.0.1', '::1'].includes(env.HOST);
  return env.NODE_ENV !== Environment.Production && local
    ? LOOPBACK_HOSTS
    : undefined;
}

export interface AppContext {
  app: Hono;
  prisma: PrismaService;
  mailer: MailerService;
  outbox: OutboxService;
  tokens: AlertTokenService;
  products: ProductsService;
  ingestion: IngestionService;
  subscriptions: AlertSubscriptionService;
  evaluation: AlertEvaluationService;
  history: AlertHistoryService;
}

/** Wires the services, HTTP hardening, and routes into one Hono application. */
export function createApp(
  env: EnvironmentVariables,
  prisma: PrismaService = new PrismaService(),
): AppContext {
  const tokens = new AlertTokenService(
    env.ALERT_TOKEN_SECRET,
    env.FRONTEND_URL,
  );
  const transport =
    env.MAIL_TRANSPORT === 'resend' && env.RESEND_API_KEY && env.MAIL_FROM
      ? new ResendMailTransport(env.RESEND_API_KEY, env.MAIL_FROM)
      : undefined;
  if (
    !transport &&
    (env.MAIL_TRANSPORT === 'resend' || env.NODE_ENV === Environment.Production)
  ) {
    throw new Error('Real mail transport is not configured');
  }
  const mailer = new MailerService(transport);
  const budget = transport
    ? new MailDispatchBudget(prisma, env.MAIL_ATTEMPTS_PER_MINUTE)
    : undefined;
  const outbox = new OutboxService(prisma, mailer, tokens, budget);
  const products = new ProductsService(prisma);
  const evaluation = new AlertEvaluationService(prisma, outbox);
  const ingestion = new IngestionService(prisma, evaluation, products);
  const signupQuota = env.ALERT_SIGNUP_QUOTA_SECRET
    ? new AlertSignupQuota(env.ALERT_SIGNUP_QUOTA_SECRET)
    : undefined;
  if (
    env.NODE_ENV === Environment.Production &&
    env.ALERT_SIGNUPS_ENABLED === 'true' &&
    !signupQuota
  ) {
    throw new Error('Shared alert signup quotas are not configured');
  }
  const subscriptions = new AlertSubscriptionService(
    prisma,
    outbox,
    tokens,
    signupQuota,
  );
  const history = new AlertHistoryService(prisma);

  const app = new Hono();
  const httpLogger = createLogger('HTTP');
  const errorLogger = createLogger('Error');
  const hosts = allowedHosts(env);
  const allowedOrigins = env.CORS_ORIGIN
    ? env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : DEV_ORIGINS;
  const trustProxy = env.TRUST_PROXY ?? 0;
  const production = env.NODE_ENV === Environment.Production;
  const exposure = env.API_EXPOSURE ?? (production ? 'public' : undefined);
  const crawlerAccess =
    exposure === 'public'
      ? null
      : exposure === 'internal'
        ? requireConfiguredKey(env.CRAWLER_API_KEY)
        : undefined;
  const adminAccess =
    exposure === 'public'
      ? null
      : exposure === 'internal'
        ? requireConfiguredKey(env.ADMIN_API_KEY)
        : undefined;

  // No shared or browser cache for API responses, including errors and preflights.
  app.use('*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  // Blocks DNS rebinding: a foreign domain resolving to this server
  if (hosts) {
    app.use('*', async (c, next) => {
      const name = c.req.header('host')?.toLowerCase().replace(/:\d+$/, '');
      if (!name || !hosts.includes(name)) {
        throw new MisdirectedRequestError();
      }
      await next();
    });
  }

  // Strict API security headers: the API only serves JSON
  app.use('*', async (c, next) => {
    await next();
    c.header(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    c.header('X-Frame-Options', 'DENY');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'no-referrer');
  });

  app.use(
    '*',
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['Content-Type', 'x-api-key'],
      credentials: false,
    }),
  );

  // Never log raw URLs, query strings or headers.
  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    const duration = Date.now() - start;
    if (duration > 500) {
      httpLogger.warn(
        `[SLOW QUERY] ${c.req.method} ${c.res.status} +${duration}ms`,
      );
    } else {
      httpLogger.log(`${c.req.method} ${c.res.status} +${duration}ms`);
    }
  });

  // Global rate limit: max 100 requests/min per IP
  app.use('*', rateLimit({ limit: 100, windowMs: 60_000, trustProxy }));

  // Reject non-JSON mutation bodies (e.g. HTML form CSRF)
  app.use('*', async (c, next) => {
    if (!SAFE_METHODS.has(c.req.method)) {
      const type = c.req
        .header('content-type')
        ?.split(';')[0]
        .trim()
        .toLowerCase();
      if (type !== 'application/json') {
        throw new UnsupportedMediaTypeError();
      }
    }
    await next();
  });

  /** Health check: proves the server answers. It does not query the database. */
  app.get('/ping', (c) => c.text('pong'));
  app.route('/', createProductsRoutes(products, ingestion, crawlerAccess));
  app.route(
    '/alerts',
    createAlertsRoutes(
      subscriptions,
      evaluation,
      history,
      trustProxy,
      adminAccess,
      exposure !== 'internal' &&
        (env.ALERT_SIGNUPS_ENABLED === 'true' ||
          (!production && env.ALERT_SIGNUPS_ENABLED !== 'false')),
    ),
  );

  app.notFound((c) => {
    return c.json(
      {
        statusCode: 404,
        timestamp: new Date().toISOString(),
        path: '*',
        method: c.req.method,
        message: 'Not Found',
        error: 'Not Found',
      },
      404,
    );
  });

  app.onError((err, c) => {
    const safePath = routePath(c) ?? '*';

    if (err instanceof AppError) {
      const message =
        typeof err.details === 'string'
          ? redactEmails(err.details)
          : err.details;
      errorLogger.warn(`[${c.req.method}] ${safePath} - Status ${err.status}`);
      return c.json(
        {
          statusCode: err.status,
          timestamp: new Date().toISOString(),
          path: safePath,
          method: c.req.method,
          message,
          error: err.error,
        },
        err.status as ContentfulStatusCode,
      );
    }

    errorLogger.error(`[${c.req.method}] ${safePath} - Status 500`);
    return c.json(
      {
        statusCode: 500,
        timestamp: new Date().toISOString(),
        path: safePath,
        method: c.req.method,
        message: 'Internal server error',
        error: 'Internal Server Error',
      },
      500,
    );
  });

  return {
    app,
    prisma,
    mailer,
    outbox,
    tokens,
    products,
    ingestion,
    subscriptions,
    evaluation,
    history,
  };
}
