import { adjustmentSchema, receiptSchema, warehouseWriteSchema } from '@sa/contracts';
import { Router } from 'express';
import type { ApiEnv } from '../../lib/env.js';
import { beginIdempotency, finishIdempotency } from '../../lib/idempotency.js';
import { throwRpc } from '../../lib/rpc.js';
import { getServiceClient } from '../../lib/supabase.js';
import { asyncRoute, requireAuth, requirePermission, type Actor, type AuthResolver } from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

export function inventoryRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/admin/warehouses',
    auth,
    requirePermission('inventory.read'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('warehouses')
        .select('id, code, name, line1, city, postal_code, country_code, is_active, is_default')
        .order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Warehouses could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          code: row.code,
          name: row.name,
          line1: row.line1,
          city: row.city,
          postalCode: row.postal_code,
          countryCode: row.country_code,
          isActive: row.is_active,
          isDefault: row.is_default,
        })),
      });
    }),
  );

  router.post(
    '/admin/warehouses',
    auth,
    requirePermission('settings.manage'),
    asyncRoute(async (req, res) => {
      const body = warehouseWriteSchema.parse(req.body);
      const code = asRaBrand(body.code);
      const name = asRaBrand(body.name);
      const supabase = getServiceClient(env);
      if (body.isDefault) {
        await supabase.from('warehouses').update({ is_default: false }).eq('is_default', true);
      }
      const { data, error } = await supabase
        .from('warehouses')
        .insert({
          code,
          name,
          line1: body.line1 ?? null,
          city: body.city ?? null,
          postal_code: body.postalCode ?? null,
          is_default: body.isDefault,
        })
        .select('id, code, name')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The warehouse could not be saved.');
      res.status(201).json({ data });
    }),
  );

  router.get(
    '/inventory/balances',
    auth,
    requirePermission('inventory.read'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('inventory_balances')
        .select(
          'id, warehouse_id, on_hand, reserved_quantity, payment_hold_quantity, allocated_quantity, warehouses(name, code), product_variants(id, sku, name, products(name))',
        )
        .order('updated_at', { ascending: false });
      if (error) throw new AppError(409, 'CONFLICT', 'Stock could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => {
          const warehouse = firstOf(row.warehouses as { name: string; code: string } | { name: string; code: string }[] | null);
          const variant = firstOf(
            row.product_variants as unknown as
              | { id: string; sku: string; name: string; products: { name: string } | { name: string }[] | null }
              | { id: string; sku: string; name: string; products: { name: string } | { name: string }[] | null }[]
              | null,
          );
          const product = variant ? firstOf(variant.products) : null;
          const available = row.on_hand - row.reserved_quantity - row.payment_hold_quantity - row.allocated_quantity;
          return {
            id: row.id,
            warehouseId: row.warehouse_id,
            variantId: variant?.id ?? null,
            sku: variant?.sku ?? '',
            variantName: variant?.name ?? '',
            productName: product?.name ?? '',
            warehouseName: warehouse?.name ?? '',
            warehouseCode: warehouse?.code ?? '',
            onHand: row.on_hand,
            reserved: row.reserved_quantity,
            paymentHold: row.payment_hold_quantity,
            allocated: row.allocated_quantity,
            available,
          };
        }),
      });
    }),
  );

  router.post(
    '/inventory/receipts',
    auth,
    requirePermission('inventory.write'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = receiptSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('apply_inventory_movement', {
        p_warehouse_id: body.warehouseId,
        p_variant_id: body.variantId,
        p_movement_type: 'receipt',
        p_on_hand_delta: body.quantity,
        p_reserved_delta: 0,
        p_payment_hold_delta: 0,
        p_allocated_delta: 0,
        p_reference_type: 'receipt',
        p_reference_id: null,
        p_reason: body.reason ?? null,
        p_actor_profile_id: actor.profileId,
      });
      if (error) throwRpc(error);
      const payload = { data: { received: body.quantity, movement: data } };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  router.post(
    '/inventory/adjustments',
    auth,
    requirePermission('inventory.write'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = adjustmentSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('apply_inventory_movement', {
        p_warehouse_id: body.warehouseId,
        p_variant_id: body.variantId,
        p_movement_type: 'adjustment',
        p_on_hand_delta: body.quantityDelta,
        p_reserved_delta: 0,
        p_payment_hold_delta: 0,
        p_allocated_delta: 0,
        p_reference_type: 'adjustment',
        p_reference_id: null,
        p_reason: body.reason,
        p_actor_profile_id: actor.profileId,
      });
      if (error) throwRpc(error);
      const payload = { data: { quantityDelta: body.quantityDelta, movement: data } };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  router.get(
    '/inventory/movements',
    auth,
    requirePermission('inventory.read'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('inventory_movements')
        .select(
          'id, movement_type, on_hand_delta, reserved_delta, reason, created_at, warehouses(name), product_variants(sku, products(name))',
        )
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new AppError(409, 'CONFLICT', 'The stock ledger could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => {
          const warehouse = firstOf(row.warehouses as { name: string } | { name: string }[] | null);
          const variant = firstOf(
            row.product_variants as unknown as
              | { sku: string; products: { name: string } | { name: string }[] | null }
              | { sku: string; products: { name: string } | { name: string }[] | null }[]
              | null,
          );
          const product = variant ? firstOf(variant.products) : null;
          return {
            id: row.id,
            type: row.movement_type,
            onHandDelta: row.on_hand_delta,
            reservedDelta: row.reserved_delta,
            reason: row.reason,
            createdAt: row.created_at,
            warehouseName: warehouse?.name ?? '',
            sku: variant?.sku ?? '',
            productName: product?.name ?? '',
          };
        }),
      });
    }),
  );

  return router;
}

function asRaBrand(value: string) {
  return value.replace(/\bSA\b/g, 'RA');
}

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
