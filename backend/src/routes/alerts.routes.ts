import { Hono } from 'hono';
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
import { rateLimit } from '../common/http/rate-limit';
import { parseJsonBody, parseQueryParams } from '../common/http/validation';

export function createAlertsRoutes(
  subscriptions: AlertSubscriptionService,
  evaluation: AlertEvaluationService,
  history: AlertHistoryService,
  trustProxy = 0,
) {
  const router = new Hono();

  router.post(
    '/',
    rateLimit({ limit: 5, windowMs: 60_000, trustProxy }),
    async (c) => {
      const payload = await parseJsonBody(c, createAlertSchema);
      return c.json(await subscriptions.create(payload), 201);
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

  router.get('/', requireApiKey, async (c) => {
    const { email, page } = parseQueryParams(c, emailQuerySchema);
    return c.json(await history.findAll(email, page));
  });

  router.post(
    '/check',
    rateLimit({ limit: 10, windowMs: 60_000, trustProxy }),
    requireApiKey,
    async (c) => {
      const { productId } = await parseJsonBody(c, checkAlertsSchema);
      return c.json(
        await evaluation.checkAlerts(productId ? [productId] : undefined),
        201,
      );
    },
  );

  router.get('/history', requireApiKey, async (c) => {
    const { email, page } = parseQueryParams(c, emailQuerySchema);
    return c.json(await history.getNotificationHistory(email, page));
  });

  return router;
}
