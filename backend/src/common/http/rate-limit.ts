import type { Context, MiddlewareHandler } from 'hono';
import { isIP } from 'node:net';
import { TooManyRequestsError } from '../errors';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;

export function extractClientIp(c: Context, trustProxy: number): string {
  if (trustProxy > 0) {
    const forwarded = c.req.header('x-forwarded-for');
    if (forwarded) {
      const ips = forwarded
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const ip = normalizeIp(ips[ips.length - trustProxy]);
      if (ip) return ip;
    }
  }
  const incoming = (
    c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined
  )?.incoming;
  return normalizeIp(incoming?.socket?.remoteAddress) ?? 'unknown';
}

function normalizeIp(raw?: string): string | undefined {
  if (!raw) return;
  const address = raw.toLowerCase();
  const mapped = address.startsWith('::ffff:') ? address.slice(7) : '';
  if (isIP(mapped) === 4) return mapped;
  if (isIP(address) === 4) return address;
  if (isIP(address) === 6 && !address.includes('%')) {
    return new URL(`http://[${address}]`).hostname;
  }
}

export function rateLimit(options: {
  limit: number;
  windowMs: number;
  trustProxy?: number;
}): MiddlewareHandler {
  const { limit, windowMs, trustProxy = 0 } = options;
  const buckets = new Map<string, RateLimitBucket>();

  return async (c, next) => {
    const now = Date.now();
    const key = extractClientIp(c, trustProxy);
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (buckets.size >= MAX_BUCKETS) {
        for (const [k, v] of buckets) {
          if (v.resetAt <= now) buckets.delete(k);
        }
        if (buckets.size >= MAX_BUCKETS) {
          const [oldest] = buckets.keys();
          if (oldest) buckets.delete(oldest);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      await next();
      return;
    }

    if (existing.count >= limit) {
      throw new TooManyRequestsError('ThrottlerException: Too Many Requests');
    }

    existing.count += 1;
    await next();
  };
}
