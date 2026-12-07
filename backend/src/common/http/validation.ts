import type { Context } from 'hono';
import type { ZodType } from 'zod';
import { MAX_ID } from '../constants';
import { BadRequestError, PayloadTooLargeError } from '../errors';

export const MAX_BODY_BYTES = 100 * 1024;
const POSITIVE_INT = /^[1-9]\d{0,8}$/;

export function parsePositiveId(raw: string | undefined): number {
  if (!raw || !POSITIVE_INT.test(raw)) {
    throw new BadRequestError('Invalid numeric identifier');
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_ID) {
    throw new BadRequestError('Identifier out of range');
  }
  return value;
}

export async function parseJsonBody<T>(
  c: Context,
  schema: ZodType<T>,
): Promise<T> {
  const contentLength = c.req.header('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new PayloadTooLargeError();
  }

  const reader = c.req.raw.body?.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof PayloadTooLargeError) throw error;
    throw new BadRequestError('Invalid request body');
  } finally {
    reader?.releaseLock();
  }
  const rawText = Buffer.concat(chunks, bytes).toString('utf8');

  let parsedJson: unknown;
  try {
    parsedJson = rawText.length > 0 ? JSON.parse(rawText) : {};
  } catch {
    throw new BadRequestError('Invalid request body');
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw new BadRequestError(
      result.error.issues.map((issue) => issue.message),
    );
  }
  return result.data;
}

export function parseQueryParams<T>(c: Context, schema: ZodType<T>): T {
  const all = c.req.queries();
  const flat = Object.create(null) as Record<string, string>;

  for (const [key, values] of Object.entries(all)) {
    if (values.length > 1) {
      throw new BadRequestError('Duplicate query parameter');
    }
    if (values.length === 1) {
      flat[key] = values[0];
    }
  }

  const result = schema.safeParse(flat);
  if (!result.success) {
    throw new BadRequestError(
      result.error.issues.map((issue) => issue.message),
    );
  }
  return result.data;
}
