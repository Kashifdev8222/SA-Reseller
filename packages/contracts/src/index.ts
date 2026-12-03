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

export const resellerStatusSchema = z.enum(['pending', 'active', 'suspended', 'rejected']);

export const meResponseSchema = z.object({
  data: z.object({
    id: z.string().uuid(),
    email: z.string(),
    fullName: z.string(),
    phone: z.string().nullable(),
    status: z.enum(['active', 'disabled']),
    roles: z.array(z.string()),
    permissions: z.array(z.string()),
    reseller: z
      .object({
        id: z.string().uuid(),
        status: resellerStatusSchema,
        businessName: z.string(),
        contactName: z.string(),
        phone: z.string().nullable(),
        brandName: z.string().nullable(),
        brandingDetails: z.string().nullable(),
      })
      .nullable(),
  }),
});

export const patchMeSchema = z.object({
  fullName: z.string().trim().min(1).optional(),
  phone: z.string().trim().nullable().optional(),
});

export const resellerProfileSchema = z.object({
  businessName: z.string().trim().min(1),
  contactName: z.string().trim().min(1),
  phone: z.string().trim().nullable().optional(),
  brandName: z.string().trim().nullable().optional(),
  brandingDetails: z.string().trim().nullable().optional(),
});

export const registerFormSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your name'),
  businessName: z.string().trim().min(1, 'Enter the business name'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
});

export const signInFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

export const addressSchema = z.object({
  label: z.string().trim().default(''),
  recipientName: z.string().trim().min(1),
  phone: z.string().trim().nullable().optional(),
  line1: z.string().trim().min(1),
  line2: z.string().trim().nullable().optional(),
  city: z.string().trim().min(1),
  region: z.string().trim().nullable().optional(),
  postalCode: z.string().trim().min(1),
  countryCode: z.string().trim().length(2).default('GB'),
  isDefault: z.boolean().default(false),
});

export const staffInviteSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(1),
  role: z.enum(['super_admin', 'warehouse_staff']),
});

export const rolePatchSchema = z.object({
  roles: z.array(z.enum(['super_admin', 'reseller', 'warehouse_staff'])).min(1),
});

export const statusPatchSchema = z.object({
  status: z.enum(['active', 'disabled']),
});

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type MeResponse = z.infer<typeof meResponseSchema>;
export type ResellerProfileInput = z.infer<typeof resellerProfileSchema>;
export type RegisterFormInput = z.infer<typeof registerFormSchema>;
export type SignInFormInput = z.infer<typeof signInFormSchema>;

export function formatPence(amountMinor: number): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY_CODE,
  }).format(amountMinor / 100);
}
