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

export const catalogQuerySchema = pageQuerySchema.extend({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name']).default('newest'),
});

export const namedRecordSchema = z.object({
  name: z.string().trim().min(1),
});

export const productWriteSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().default(''),
  categoryId: z.string().uuid().nullable().optional(),
  brandId: z.string().uuid().nullable().optional(),
  packingNotes: z.string().trim().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).default('active'),
  sku: z.string().trim().min(1),
  variantName: z.string().trim().min(1).default('Default'),
  wholesalePriceMinor: z.number().int().nonnegative(),
  suggestedRetailMinor: z.number().int().nonnegative().nullable().optional(),
});

export const warehouseWriteSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  line1: z.string().trim().nullable().optional(),
  city: z.string().trim().nullable().optional(),
  postalCode: z.string().trim().nullable().optional(),
  isDefault: z.boolean().default(false),
});

export const receiptSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int().positive(),
  reason: z.string().trim().optional(),
});

export const reservationCreateSchema = z.object({
  variantId: z.string().uuid(),
  warehouseId: z.string().uuid().optional(),
  quantity: z.number().int().positive(),
});

export const purchaseCreateSchema = z.object({
  variantId: z.string().uuid(),
  warehouseId: z.string().uuid().optional(),
  quantity: z.number().int().positive(),
  reservationId: z.string().uuid().optional(),
});

export const productPatchSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  brandId: z.string().uuid().nullable().optional(),
  packingNotes: z.string().trim().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  variantId: z.string().uuid().optional(),
  wholesalePriceMinor: z.number().int().nonnegative().optional(),
  suggestedRetailMinor: z.number().int().nonnegative().nullable().optional(),
});

export const adjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantityDelta: z.number().int().refine((value) => value !== 0, 'Enter a quantity other than zero'),
  reason: z.string().trim().min(1, 'A reason is required'),
});

export const imageUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().min(1).max(3_000_000),
  alt: z.string().trim().optional(),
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
