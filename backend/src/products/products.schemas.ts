import { z } from 'zod';
import {
  MAX_INGEST_ITEMS,
  MAX_PRICE,
  MIN_PRICE,
  SUPPORTED_CURRENCIES,
} from '../common/constants';
import { stripControlChars } from '../common/utils/sanitize';
import { isPriceDate } from './dto/is-price-date';

const cleanString = (min: number, max: number) =>
  z
    .string()
    .transform((value) => stripControlChars(value))
    .pipe(z.string().min(min).max(max));

const httpUrl = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Invalid HTTP(S) URL');

export const findProductsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: cleanString(0, 100).optional(),
    category: cleanString(0, 50).optional(),
  })
  .strict();

export type FindProductsQueryInput = z.infer<typeof findProductsQuerySchema>;

export const ingestItemSchema = z
  .object({
    sku: cleanString(1, 100),
    name: cleanString(1, 200),
    price: z.number().finite().min(MIN_PRICE).max(MAX_PRICE),
    date: z
      .string()
      .refine(
        isPriceDate,
        'date must be a real, past ISO 8601 date (YYYY-MM-DD or with a zone)',
      )
      .optional(),
    category: cleanString(1, 50).optional(),
    imageUrl: httpUrl(500).optional(),
    merchant: cleanString(1, 100).optional(),
    url: httpUrl(2048).optional(),
    priceSelector: cleanString(1, 200).optional(),
    currency: z.enum(SUPPORTED_CURRENCIES as [string, ...string[]]).optional(),
    inStock: z.boolean().optional(),
  })
  .strict();

export type IngestItemInput = z.infer<typeof ingestItemSchema>;

export const ingestBatchSchema = z
  .array(ingestItemSchema)
  .max(MAX_INGEST_ITEMS, `At most ${MAX_INGEST_ITEMS} items per batch`);

export const recordPriceSchema = z
  .object({
    price: z.number().finite().min(MIN_PRICE).max(MAX_PRICE),
    merchant: cleanString(1, 100).optional(),
    inStock: z.boolean().optional(),
  })
  .strict();

export const staleOffersQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const offerCheckFailedSchema = z
  .object({
    error: cleanString(1, 300),
  })
  .strict();
