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

  assertMatchingKey(providedKey, expected);
}

function assertMatchingKey(providedKey: string | undefined, expected: string) {
  const provided = Buffer.from(providedKey ?? '');
  const wanted = Buffer.from(expected);

  if (provided.length !== wanted.length || !timingSafeEqual(provided, wanted)) {
    throw new UnauthorizedError('Invalid or missing API key');
  }
}

export function requireConfiguredKey(expected?: string): MiddlewareHandler {
  return async (c, next) => {
    if (!expected) throw new UnauthorizedError('Invalid or missing API key');
    assertMatchingKey(c.req.header('x-api-key'), expected);
    await next();
  };
}

export const requireApiKey: MiddlewareHandler = async (c, next) => {
  assertApiKey(c.req.header('x-api-key'));
  await next();
};
