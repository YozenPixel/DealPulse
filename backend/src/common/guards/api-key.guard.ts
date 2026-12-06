import { timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { UnauthorizedError } from '../errors';

/**
 * Protects administrative routes with the `x-api-key` header.
 * Without ADMIN_API_KEY access is refused, unless ALLOW_OPEN_ADMIN=true
 * outside production.
 */
export function assertApiKey(providedKey: string | undefined): void {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) {
    if (
      process.env.ALLOW_OPEN_ADMIN === 'true' &&
      process.env.NODE_ENV !== 'production'
    ) {
      return;
    }
    throw new UnauthorizedError('ADMIN_API_KEY is not configured');
  }

  const provided = Buffer.from(providedKey ?? '');
  const wanted = Buffer.from(expected);

  if (provided.length !== wanted.length || !timingSafeEqual(provided, wanted)) {
    throw new UnauthorizedError('Invalid or missing API key');
  }
}

export const requireApiKey: MiddlewareHandler = async (c, next) => {
  assertApiKey(c.req.header('x-api-key'));
  await next();
};
