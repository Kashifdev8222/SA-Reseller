import { checkoutSchema, purchaseCreateSchema, reservationCreateSchema } from '@sa/contracts';
import { Router } from 'express';
import type { ApiEnv } from '../../lib/env.js';
import { beginIdempotency, finishIdempotency } from '../../lib/idempotency.js';
import { releaseExpiredReservations } from '../../lib/jobs.js';
import { throwRpc } from '../../lib/rpc.js';
import { getServiceClient } from '../../lib/supabase.js';
import {
  asyncRoute,
  requireAuth,
  requirePermission,
  requireTradingReseller,
  type Actor,
  type AuthResolver,
} from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';
import { openStripeCheckout } from '../finance/stripe.js';

export function tradingRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/reservations',
    auth,
    requirePermission('reservation.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      await releaseExpiredReservations(env);
      const supabase = getServiceClient(env);
      let request = supabase
        .from('reservations')
        .select(
          'id, status, expires_at, created_at, reseller_profile_id, reservation_items(variant_id, quantity, wholesale_price_minor, gross_amount_minor, status, product_variants(id, sku, name, products(name, slug, product_images(storage_path, is_primary))))',
        )
        .order('created_at', { ascending: false });
      if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Reservations could not be loaded.');
      res.json({ data: (data ?? []).map(presentReservation) });
    }),
  );

  router.post(
    '/reservations',
    auth,
    requirePermission('reservation.create'),
    requireTradingReseller,
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      await releaseExpiredReservations(env);
      const body = reservationCreateSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('create_reservation', {
        p_reseller_profile_id: actor.reseller!.id,
        p_variant_id: body.variantId,
        p_warehouse_id: body.warehouseId ?? null,
        p_quantity: body.quantity,
        p_actor_profile_id: actor.profileId,
      });
      if (error) throwRpc(error);
      const payload = { data };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  router.post(
    '/reservations/:id/cancel',
    auth,
    requirePermission('reservation.read'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      const { data: row, error: readError } = await supabase
        .from('reservations')
        .select('id, reseller_profile_id')
        .eq('id', req.params.id)
        .maybeSingle();
      if (readError) throw new AppError(409, 'CONFLICT', 'The reservation could not be loaded.');
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.');
      const owns = actor.reseller?.id === row.reseller_profile_id;
      if (!owns && !actor.permissions.includes('admin.access')) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action.');
      }
      const { data, error } = await supabase.rpc('cancel_reservation', {
        p_reservation_id: row.id,
        p_actor_profile_id: actor.profileId,
      });
      if (error) throwRpc(error);
      res.json({ data });
    }),
  );

  router.get(
    '/purchases',
    auth,
    requirePermission('purchase.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      let request = supabase
        .from('purchases')
        .select(
          'id, status, gross_minor, net_minor, vat_minor, currency_code, created_at, purchase_items(quantity, wholesale_price_minor, gross_amount_minor, product_variants(sku, products(name, slug)))',
        )
        .order('created_at', { ascending: false });
      if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Purchases could not be loaded.');
      res.json({ data: (data ?? []).map(presentPurchase) });
    }),
  );

  router.post(
    '/purchases',
    auth,
    requirePermission('purchase.create'),
    requireTradingReseller,
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = purchaseCreateSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('create_purchase', {
        p_reseller_profile_id: actor.reseller!.id,
        p_variant_id: body.variantId,
        p_warehouse_id: body.warehouseId ?? null,
        p_quantity: body.quantity,
        p_reservation_id: body.reservationId ?? null,
      });
      if (error) throwRpc(error);
      const payload = { data };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  router.post(
    '/payments/checkout',
    auth,
    requirePermission('payment.checkout'),
    requireTradingReseller,
    asyncRoute(async (req, res) => {
      if (!env.stripeSecretKey) {
        throw new AppError(
          409,
          'NOT_CONFIGURED',
          'Stripe is not configured yet. Add the Stripe secret key, then checkout can hold stock.',
        );
      }
      const actor = res.locals.actor as Actor;
      const body = checkoutSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('start_wholesale_checkout', {
        p_reseller_profile_id: actor.reseller!.id,
        p_purchase_id: body.purchaseId,
      });
      if (error) throwRpc(error);
      const started = data as { grossMinor: number; expiresAt: string } | null;
      if (!started || !Number.isInteger(Number(started.grossMinor))) {
        throw new AppError(409, 'CONFLICT', 'Checkout could not be started.');
      }
      let url: string | null = null;
      try {
        url = await openStripeCheckout(env, body.purchaseId, Number(started.grossMinor));
      } catch {
        url = null;
      }
      if (!url) {
        await supabase.rpc('release_wholesale_checkout', {
          p_purchase_id: body.purchaseId,
          p_reason: 'cancelled',
        });
        throw new AppError(409, 'CONFLICT', 'Stripe checkout could not be opened, so the stock hold was released.');
      }
      const payload = { data: { url, expiresAt: started.expiresAt, purchaseId: body.purchaseId } };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  return router;
}

function presentReservation(row: {
  id: string;
  status: string;
  expires_at: string;
  created_at: string;
  reservation_items: unknown;
}) {
  const item = firstOf(
    row.reservation_items as
      | { variant_id?: string; quantity: number; wholesale_price_minor: number; gross_amount_minor: number; product_variants: unknown }
      | { variant_id?: string; quantity: number; wholesale_price_minor: number; gross_amount_minor: number; product_variants: unknown }[]
      | null,
  );
  const variant = firstOf(
    item?.product_variants as { id?: string; sku: string; products: unknown } | { id?: string; sku: string; products: unknown }[] | null,
  );
  const product = variant
    ? firstOf(
        variant.products as
          | { name: string; slug: string; product_images?: { storage_path: string; is_primary: boolean }[] }
          | { name: string; slug: string; product_images?: { storage_path: string; is_primary: boolean }[] }[]
          | null,
      )
    : null;
  const rawImages = product?.product_images;
  const images = !rawImages ? [] : Array.isArray(rawImages) ? rawImages : [rawImages];
  const image = images.find((entry) => entry.is_primary) ?? images[0] ?? null;
  return {
    id: row.id,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    quantity: item?.quantity ?? 0,
    variantId: item?.variant_id ?? variant?.id ?? null,
    wholesalePriceMinor: Number(item?.wholesale_price_minor ?? 0),
    grossMinor: Number(item?.gross_amount_minor ?? 0),
    sku: variant?.sku ?? '',
    productName: product?.name ?? '',
    productSlug: product?.slug ?? '',
    imagePath: image?.storage_path ?? null,
  };
}

function presentPurchase(row: {
  id: string;
  status: string;
  gross_minor: number;
  net_minor: number;
  vat_minor: number;
  currency_code: string;
  created_at: string;
  purchase_items: unknown;
}) {
  const item = firstOf(
    row.purchase_items as
      | { quantity: number; product_variants: unknown }
      | { quantity: number; product_variants: unknown }[]
      | null,
  );
  const variant = firstOf(item?.product_variants as { products: unknown } | { products: unknown }[] | null);
  const product = variant ? firstOf(variant.products as { name: string; slug: string } | { name: string; slug: string }[] | null) : null;
  return {
    id: row.id,
    status: row.status,
    createdAt: row.created_at,
    currencyCode: row.currency_code,
    netMinor: Number(row.net_minor),
    vatMinor: Number(row.vat_minor),
    grossMinor: Number(row.gross_minor),
    quantity: item?.quantity ?? 0,
    productName: product?.name ?? '',
    productSlug: product?.slug ?? '',
    allocated: false,
  };
}

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
