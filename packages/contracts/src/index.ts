import { z } from 'zod';

/** Transaction currency is GBP. Amounts are integer pence. */
export const CURRENCY_CODE = 'GBP' as const;
export const CURRENCY_SYMBOL = '£' as const;
export const LOCALE = 'en-GB' as const;
export const OPERATING_COUNTRY = 'GB' as const;
export const RESERVATION_HOURS = 72 as const;

export const errorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.unknown()).optional(),
  }),
});

export const healthResponseSchema = z.object({
  data: z.object({
    status: z.literal('ok'),
    service: z.literal('sa-reseller-api'),
    database: z.enum(['not_configured', 'connected', 'schema_missing', 'unreachable']),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;

export function formatPence(amountMinor: number): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY_CODE,
  }).format(amountMinor / 100);
}
