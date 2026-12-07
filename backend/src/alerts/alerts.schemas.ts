import { z } from 'zod';
import { MAX_ID, MAX_PRICE, MIN_PRICE } from '../common/constants';

const plainEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .regex(/^[A-Za-z0-9.!#$%&'*+/=?^_{|}~-]+@/, {
    message: 'email must be a plain address',
  });

export const createAlertSchema = z
  .object({
    email: plainEmail,
    productId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^(general|[1-9]\d{0,8})$/, {
        message: 'productId must be "general" or a positive integer',
      }),
    productName: z.string().max(200).optional(),
    targetPrice: z.preprocess(
      (value) =>
        value === '' || value === null || value === undefined
          ? undefined
          : Number(value),
      z.number().finite().min(MIN_PRICE).max(MAX_PRICE).optional(),
    ),
  })
  .strict();

export type CreateAlertInput = z.infer<typeof createAlertSchema>;

export const tokenSchema = z
  .object({
    token: z
      .string()
      .regex(/^[A-Za-z0-9_.-]{10,200}$/, { message: 'Invalid link' }),
  })
  .strict();

export const emailQuerySchema = z
  .object({
    email: plainEmail.optional(),
    page: z.coerce.number().int().min(1).max(10_000).optional(),
  })
  .strict();

export const checkAlertsSchema = z
  .object({
    productId: z.number().int().positive().max(MAX_ID).optional(),
  })
  .strict();
