import {
  chargeDefinitionWriteSchema,
  chargeRuleWriteSchema,
  courierWriteSchema,
  shippingMethodWriteSchema,
  shippingZoneWriteSchema,
} from '@sa/contracts';
import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { getServiceClient } from '../../lib/supabase.js';
import { asyncRoute, requireAuth, requirePermission, type AuthResolver } from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

export function shippingRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);
  const manageShipping = [auth, requirePermission('shipping.manage')] as const;
  const managePricing = [auth, requirePermission('pricing.manage')] as const;

  router.get(
    '/admin/couriers',
    ...manageShipping,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.from('couriers').select('id, name, code, is_active, tracking_url_template').order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Couriers could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          code: row.code,
          isActive: row.is_active,
          trackingUrlTemplate: row.tracking_url_template,
        })),
      });
    }),
  );

  router.post(
    '/admin/couriers',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const body = courierWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('couriers')
        .insert({
          name: body.name,
          code: body.code,
          is_active: body.isActive,
          tracking_url_template: emptyToNull(body.trackingUrlTemplate),
        })
        .select('id, name, code, is_active')
        .single();
      if (error || !data) throw duplicateOrConflict(error, 'The courier could not be saved.');
      res.status(201).json({ data: { id: data.id, name: data.name, code: data.code, isActive: data.is_active } });
    }),
  );

  router.patch(
    '/admin/couriers/:id',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = z
        .object({
          name: z.string().trim().min(1).optional(),
          code: z.string().trim().min(1).max(40).optional(),
          isActive: z.boolean().optional(),
          trackingUrlTemplate: z.string().trim().nullable().optional(),
        })
        .parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('couriers')
        .update({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.code !== undefined ? { code: body.code } : {}),
          ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
          ...(body.trackingUrlTemplate !== undefined ? { tracking_url_template: emptyToNull(body.trackingUrlTemplate) } : {}),
        })
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw duplicateOrConflict(error, 'The courier could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Courier not found.');
      res.json({ data: { id: data.id } });
    }),
  );

  router.get(
    '/admin/shipping-methods',
    ...manageShipping,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('shipping_methods')
        .select('id, name, code, is_active, courier_id')
        .order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Delivery methods could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          code: row.code,
          isActive: row.is_active,
          courierId: row.courier_id,
        })),
      });
    }),
  );

  router.post(
    '/admin/shipping-methods',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const body = shippingMethodWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('shipping_methods')
        .insert({
          name: body.name,
          code: body.code,
          is_active: body.isActive,
          courier_id: body.courierId ?? null,
        })
        .select('id, name, code, is_active, courier_id')
        .single();
      if (error || !data) throw duplicateOrConflict(error, 'The delivery method could not be saved.');
      res.status(201).json({
        data: { id: data.id, name: data.name, code: data.code, isActive: data.is_active, courierId: data.courier_id },
      });
    }),
  );

  router.patch(
    '/admin/shipping-methods/:id',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = z
        .object({
          name: z.string().trim().min(1).optional(),
          code: z.string().trim().min(1).max(40).optional(),
          courierId: z.string().uuid().nullable().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('shipping_methods')
        .update({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.code !== undefined ? { code: body.code } : {}),
          ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
          ...(body.courierId !== undefined ? { courier_id: body.courierId } : {}),
        })
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw duplicateOrConflict(error, 'The delivery method could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Delivery method not found.');
      res.json({ data: { id: data.id } });
    }),
  );

  router.get(
    '/admin/shipping-zones',
    ...manageShipping,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('shipping_zones')
        .select('id, name, shipping_zone_regions(country_code, postal_pattern)')
        .order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Delivery zones could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => {
          const regions = Array.isArray(row.shipping_zone_regions) ? row.shipping_zone_regions : [];
          return {
            id: row.id,
            name: row.name,
            regions: regions.map((region) => ({
              countryCode: region.country_code,
              postalPattern: region.postal_pattern,
            })),
          };
        }),
      });
    }),
  );

  router.post(
    '/admin/shipping-zones',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const body = shippingZoneWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.from('shipping_zones').insert({ name: body.name }).select('id, name').single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The delivery zone could not be saved.');
      const region = await supabase.from('shipping_zone_regions').insert({
        shipping_zone_id: data.id,
        country_code: body.countryCode.toUpperCase(),
        postal_pattern: emptyToNull(body.postalPattern),
      });
      if (region.error) throw new AppError(409, 'CONFLICT', 'The delivery zone could not be saved.');
      res.status(201).json({
        data: {
          id: data.id,
          name: data.name,
          regions: [{ countryCode: body.countryCode.toUpperCase(), postalPattern: emptyToNull(body.postalPattern) }],
        },
      });
    }),
  );

  router.patch(
    '/admin/shipping-zones/:id',
    ...manageShipping,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = z.object({ name: z.string().trim().min(1) }).parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.from('shipping_zones').update({ name: body.name }).eq('id', id).select('id').maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The delivery zone could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Delivery zone not found.');
      res.json({ data: { id: data.id } });
    }),
  );

  router.get(
    '/admin/charge-definitions',
    ...managePricing,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_definitions')
        .select('id, code, name, charge_type, is_active, currency_code')
        .order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Charge types could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          code: row.code,
          name: row.name,
          chargeType: row.charge_type,
          isActive: row.is_active,
          currencyCode: row.currency_code,
        })),
      });
    }),
  );

  router.post(
    '/admin/charge-definitions',
    ...managePricing,
    asyncRoute(async (req, res) => {
      const body = chargeDefinitionWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_definitions')
        .insert({
          name: body.name,
          code: body.code,
          charge_type: body.chargeType,
          is_active: body.isActive,
          currency_code: 'GBP',
        })
        .select('id, code, name, charge_type, is_active')
        .single();
      if (error || !data) throw duplicateOrConflict(error, 'The charge could not be saved.');
      res.status(201).json({
        data: { id: data.id, code: data.code, name: data.name, chargeType: data.charge_type, isActive: data.is_active },
      });
    }),
  );

  router.patch(
    '/admin/charge-definitions/:id',
    ...managePricing,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = z
        .object({
          name: z.string().trim().min(1).optional(),
          code: z.string().trim().min(1).max(40).optional(),
          chargeType: z.enum(['delivery', 'failed_delivery']).optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_definitions')
        .update({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.code !== undefined ? { code: body.code } : {}),
          ...(body.chargeType !== undefined ? { charge_type: body.chargeType } : {}),
          ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
        })
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw duplicateOrConflict(error, 'The charge could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Charge not found.');
      res.json({ data: { id: data.id } });
    }),
  );

  router.get(
    '/admin/charge-rules',
    ...managePricing,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_rules')
        .select(
          'id, priority, calculation, amount_minor, shipping_method_id, shipping_zone_id, effective_from, effective_to, charge_definitions(name, charge_type, code)',
        )
        .order('priority', { ascending: false });
      if (error) throw new AppError(409, 'CONFLICT', 'Delivery prices could not be loaded.');
      res.json({ data: (data ?? []).map(presentRule) });
    }),
  );

  router.post(
    '/admin/charge-rules',
    ...managePricing,
    asyncRoute(async (req, res) => {
      const body = chargeRuleWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_rules')
        .insert({
          charge_definition_id: body.chargeDefinitionId,
          amount_minor: body.amountMinor,
          calculation: body.calculation,
          priority: body.priority,
          shipping_method_id: body.shippingMethodId ?? null,
          shipping_zone_id: body.shippingZoneId ?? null,
          product_id: body.productId ?? null,
          effective_to: body.effectiveTo ?? null,
        })
        .select('id, amount_minor')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The delivery price could not be saved.');
      res.status(201).json({ data: { id: data.id, amountMinor: Number(data.amount_minor) } });
    }),
  );

  router.patch(
    '/admin/charge-rules/:id',
    ...managePricing,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = z
        .object({
          amountMinor: z.number().int().nonnegative().optional(),
          calculation: z.enum(['flat', 'per_unit', 'per_kg']).optional(),
          priority: z.number().int().optional(),
          shippingMethodId: z.string().uuid().nullable().optional(),
          shippingZoneId: z.string().uuid().nullable().optional(),
          productId: z.string().uuid().nullable().optional(),
          effectiveTo: z.string().datetime().nullable().optional(),
        })
        .parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('charge_rules')
        .update({
          ...(body.amountMinor !== undefined ? { amount_minor: body.amountMinor } : {}),
          ...(body.calculation !== undefined ? { calculation: body.calculation } : {}),
          ...(body.priority !== undefined ? { priority: body.priority } : {}),
          ...(body.shippingMethodId !== undefined ? { shipping_method_id: body.shippingMethodId } : {}),
          ...(body.shippingZoneId !== undefined ? { shipping_zone_id: body.shippingZoneId } : {}),
          ...(body.productId !== undefined ? { product_id: body.productId } : {}),
          ...(body.effectiveTo !== undefined ? { effective_to: body.effectiveTo } : {}),
        })
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The delivery price could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Delivery price not found.');
      res.json({ data: { id: data.id } });
    }),
  );

  router.delete(
    '/admin/charge-rules/:id',
    ...managePricing,
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const supabase = getServiceClient(env);
      const used = await supabase
        .from('fulfillment_charges')
        .select('id', { count: 'exact', head: true })
        .eq('charge_rule_id', id);
      if (used.error) throw new AppError(409, 'CONFLICT', 'The delivery price could not be removed.');
      if ((used.count ?? 0) > 0) {
        throw new AppError(409, 'CONFLICT', 'This price is already saved on a request. End it instead of deleting it.');
      }
      const { data, error } = await supabase.from('charge_rules').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'This price is already saved on a request. End it instead of deleting it.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Delivery price not found.');
      res.status(204).send();
    }),
  );

  return router;
}

function presentRule(row: {
  id: string;
  priority: number;
  calculation: string;
  amount_minor: number;
  shipping_method_id: string | null;
  shipping_zone_id: string | null;
  effective_from: string | null;
  effective_to: string | null;
  charge_definitions: unknown;
}) {
  const definition = firstOf(
    row.charge_definitions as
      | { name: string; charge_type: string; code: string }
      | { name: string; charge_type: string; code: string }[]
      | null,
  );
  return {
    id: row.id,
    priority: row.priority,
    calculation: row.calculation,
    amountMinor: Number(row.amount_minor),
    shippingMethodId: row.shipping_method_id,
    shippingZoneId: row.shipping_zone_id,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    name: definition?.name ?? '',
    chargeType: definition?.charge_type ?? '',
    code: definition?.code ?? '',
  };
}

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function uuidParam(value: string) {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.');
  return parsed.data;
}

function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function duplicateOrConflict(error: { message?: string } | null, fallback: string): AppError {
  if (error?.message?.includes('duplicate') || error?.message?.includes('unique')) {
    return new AppError(409, 'CONFLICT', 'That code is already used.');
  }
  return new AppError(409, 'CONFLICT', fallback);
}
