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

export const adminResellerSchema = z.object({
  fullName: z.string().trim().min(1),
  businessName: z.string().trim().min(1),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Use at least 8 characters'),
  phone: z.string().trim().min(1, 'Enter a phone number'),
  website: z.string().trim().max(300).nullable().optional(),
  companyNumber: z.string().trim().max(40).nullable().optional(),
  addressLine1: z.string().trim().min(1, 'Enter the business address').max(200),
  city: z.string().trim().min(1, 'Enter the town or city').max(80),
  postalCode: z
    .string()
    .trim()
    .min(1, 'Enter the postcode')
    .max(12)
    .transform((value) => value.toUpperCase()),
  approve: z.boolean().default(true),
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
  password: z.string().min(8, 'Use at least 8 characters'),
  role: z.enum(['super_admin', 'warehouse_staff']),
});

export const staffPasswordSchema = z.object({
  password: z.string().min(8, 'Use at least 8 characters'),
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

export const quoteRequestSchema = z.object({
  shippingMethodId: z.string().uuid(),
  countryCode: z.string().trim().length(2).default('GB'),
  postalCode: z.string().trim().min(1),
  lines: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        warehouseId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});

const fulfillmentRecipientSchema = z.object({
  recipientName: z.string().trim().default(''),
  phone: z.string().trim().optional(),
  phoneAlt: z.string().trim().optional(),
  line1: z.string().trim().default(''),
  line2: z.string().trim().optional(),
  city: z.string().trim().default(''),
  region: z.string().trim().optional(),
  postalCode: z.string().trim().default(''),
  countryCode: z.string().trim().length(2).default('GB'),
  deliveryInstructions: z.string().trim().optional(),
});

export const fulfillmentCreateSchema = z
  .object({
    resellerOrderReference: z.string().trim().min(1).max(80),
    destinationType: z.enum(['end_customer', 'reseller_address']),
    resellerAddressId: z.string().uuid().optional(),
    shippingMethodId: z.string().uuid(),
    specialInstructions: z.string().trim().max(2000).optional(),
    seenGrossMinor: z.number().int().nonnegative(),
    recipient: fulfillmentRecipientSchema.optional(),
    items: z
      .array(
        z.object({
          allocationId: z.string().uuid(),
          quantity: z.number().int().positive(),
        }),
      )
      .min(1),
  })
  .superRefine((value, ctx) => {
    if (value.destinationType === 'reseller_address' && !value.resellerAddressId) {
      ctx.addIssue({ code: 'custom', path: ['resellerAddressId'], message: 'Choose an address' });
    }
    if (value.destinationType === 'end_customer' && value.resellerAddressId) {
      ctx.addIssue({ code: 'custom', path: ['resellerAddressId'], message: 'A customer delivery has no reseller address' });
    }
    if (value.destinationType === 'end_customer') {
      const recipient = value.recipient;
      if (!recipient?.recipientName || !recipient.line1 || !recipient.city || !recipient.postalCode) {
        ctx.addIssue({ code: 'custom', path: ['recipient'], message: 'Enter the recipient' });
      }
    }
  });

export const productPatchSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  brandId: z.string().uuid().nullable().optional(),
  packingNotes: z.string().trim().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  variantId: z.string().uuid().optional(),
  sku: z.string().trim().min(1).optional(),
  variantName: z.string().trim().min(1).optional(),
  wholesalePriceMinor: z.number().int().nonnegative().optional(),
  suggestedRetailMinor: z.number().int().nonnegative().nullable().optional(),
});

export const adjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantityDelta: z.number().int().refine((value) => value !== 0, 'Enter a quantity other than zero'),
  reason: z.string().trim().min(1, 'A reason is required'),
});

export const courierWriteSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1).max(40),
  isActive: z.boolean().default(true),
  trackingUrlTemplate: z.string().trim().nullable().optional(),
});

export const shippingMethodWriteSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1).max(40),
  courierId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const shippingZoneWriteSchema = z.object({
  name: z.string().trim().min(1),
  countryCode: z.string().trim().length(2).default('GB'),
  postalPattern: z.string().trim().nullable().optional(),
});

export const chargeDefinitionWriteSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1).max(40),
  chargeType: z.enum(['delivery', 'failed_delivery']),
  isActive: z.boolean().default(true),
});

export const chargeRuleWriteSchema = z.object({
  chargeDefinitionId: z.string().uuid(),
  amountMinor: z.number().int().nonnegative(),
  calculation: z.enum(['flat', 'per_unit', 'per_kg']).default('flat'),
  priority: z.number().int().default(0),
  shippingMethodId: z.string().uuid().nullable().optional(),
  shippingZoneId: z.string().uuid().nullable().optional(),
  productId: z.string().uuid().nullable().optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
});

export const fulfillmentTransitionSchema = z.object({
  toStatus: z.enum([
    'confirmed',
    'awaiting_payment',
    'ready_for_picking',
    'picking',
    'picked',
    'packing',
    'packed',
    'ready_for_dispatch',
    'dispatched',
    'in_transit',
    'delivered',
    'failed_delivery',
    'returned',
    'cancelled',
  ]),
  note: z.string().trim().min(1, 'A note is required').max(500),
});

export const shipmentWriteSchema = z.object({
  courierId: z.string().uuid().nullable().optional(),
  shippingMethodId: z.string().uuid().nullable().optional(),
  trackingNumber: z.string().trim().min(1).max(80),
});

export const checkoutSchema = z.object({
  purchaseId: z.string().uuid(),
});

export const staffAdjustmentSchema = z
  .object({
    purchaseId: z.string().uuid().optional(),
    fulfillmentRequestId: z.string().uuid().optional(),
    amountMinor: z.number().int().refine((value) => value !== 0, 'Enter an amount other than zero'),
    reason: z.string().trim().min(1, 'A reason is required'),
  })
  .superRefine((value, ctx) => {
    const links = Number(Boolean(value.purchaseId)) + Number(Boolean(value.fulfillmentRequestId));
    if (links !== 1) {
      ctx.addIssue({ code: 'custom', message: 'Choose a purchase or a fulfillment request' });
    }
  });

export const shipmentEventSchema = z.object({
  description: z.string().trim().min(1).max(500),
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
