import { Hono } from 'hono';
import type { MiddlewareHandler } from 'hono';
import { AlertEvaluationService } from '../alerts/alert-evaluation.service';
import { AlertHistoryService } from '../alerts/alert-history.service';
import { AlertSubscriptionService } from '../alerts/alert-subscription.service';
import {
  checkAlertsSchema,
  createAlertSchema,
  emailQuerySchema,
  tokenSchema,
} from '../alerts/alerts.schemas';
import { requireApiKey } from '../common/guards/api-key.guard';
import { extractClientIp, rateLimit } from '../common/http/rate-limit';
import { parseJsonBody, parseQueryParams } from '../common/http/validation';

export function createAlertsRoutes(
  subscriptions: AlertSubscriptionService,
  evaluation: AlertEvaluationService,
  history: AlertHistoryService,
  trustProxy = 0,
  adminAccess: MiddlewareHandler | null = requireApiKey,
  signupsEnabled = true,
) {
  const router = new Hono();

  if (signupsEnabled)
    router.post(
      '/',
      rateLimit({ limit: 5, windowMs: 60_000, trustProxy }),
      async (c) => {
        const payload = await parseJsonBody(c, createAlertSchema);
        return c.json(
          await subscriptions.create(payload, extractClientIp(c, trustProxy)),
          201,
        );
      },
    );

  // The signed token is the proof of ownership: no API key
  router.post(
    '/confirm',
    rateLimit({ limit: 20, windowMs: 60_000, trustProxy }),
    async (c) => {
      const { token } = await parseJsonBody(c, tokenSchema);
      return c.json(await subscriptions.confirm(token), 200);
    },
  );

  router.post(
    '/unsubscribe',
    rateLimit({ limit: 20, windowMs: 60_000, trustProxy }),
    async (c) => {
      const { token } = await parseJsonBody(c, tokenSchema);
      return c.json(await subscriptions.unsubscribe(token), 200);
    },
  );

  if (!adminAccess) return router;

  router.get('/', adminAccess, async (c) => {
    const { email, page } = parseQueryParams(c, emailQuerySchema);
    return c.json(await history.findAll(email, page));
  });

  router.post(
    '/check',
    rateLimit({ limit: 10, windowMs: 60_000, trustProxy }),
    adminAccess,
    async (c) => {
      const { productId } = await parseJsonBody(c, checkAlertsSchema);
      return c.json(
        await evaluation.checkAlerts(productId ? [productId] : undefined),
        201,
      );
    },
  );

  router.get('/history', adminAccess, async (c) => {
    const { email, page } = parseQueryParams(c, emailQuerySchema);
    return c.json(await history.getNotificationHistory(email, page));
  });

  return router;
}
