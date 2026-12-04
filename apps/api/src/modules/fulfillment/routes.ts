import { fulfillmentCreateSchema, fulfillmentTransitionSchema, quoteRequestSchema, shipmentEventSchema, shipmentWriteSchema } from '@sa/contracts';
import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { beginIdempotency, finishIdempotency } from '../../lib/idempotency.js';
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
import { assignedFulfillmentIds } from '../platform/routes.js';
import { packingSlip } from './packing-slip.js';

const statusSchema = z.enum([
  'pending',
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
]);

export function fulfillmentRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/shipping/methods',
    auth,
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('shipping_methods')
        .select('id, code, name')
        .eq('is_active', true)
        .order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Delivery methods could not be loaded.');
      res.json({ data: data ?? [] });
    }),
  );

  router.get(
    '/allocations',
    auth,
    requirePermission('allocation.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      let request = supabase
        .from('stock_allocations')
        .select(
          'id, variant_id, warehouse_id, source, status, quantity_allocated, quantity_committed, quantity_fulfilled, quantity_released, product_variants(sku, name, products(name, slug))',
        )
        .order('created_at', { ascending: false });
      if (actor.permissions.includes('admin.access')) {
        // The administrator sees every warehouse.
      } else if (actor.permissions.includes('warehouse.access')) {
        const assigned = await supabase.from('warehouse_assignments').select('warehouse_id').eq('profile_id', actor.profileId);
        if (assigned.error) throw new AppError(409, 'CONFLICT', 'Warehouse assignments could not be loaded.');
        const warehouseIds = (assigned.data ?? []).map((row) => row.warehouse_id as string);
        if (warehouseIds.length === 0) {
          res.json({ data: [] });
          return;
        }
        request = request.in('warehouse_id', warehouseIds);
      } else {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Paid stock could not be loaded.');
      res.json({ data: (data ?? []).map(presentAllocation) });
    }),
  );

  router.post(
    '/pricing/quotes',
    auth,
    requirePermission('pricing.quote'),
    requireTradingReseller,
    asyncRoute(async (req, res) => {
      const body = quoteRequestSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('quote_delivery', {
        p_shipping_method_id: body.shippingMethodId,
        p_country_code: body.countryCode.toUpperCase(),
        p_postal_code: body.postalCode,
        p_lines: body.lines.map((line) => ({
          variant_id: line.variantId,
          warehouse_id: line.warehouseId,
          quantity: line.quantity,
        })),
      });
      if (error) throwRpc(error);
      res.json({ data });
    }),
  );

  router.get(
    '/fulfillment-requests',
    auth,
    requirePermission('fulfillment.read'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const query = z.object({ status: statusSchema.optional() }).parse(req.query);
      const supabase = getServiceClient(env);
      const scoped = await warehouseRequestIds(env, actor);
      if (scoped && scoped.length === 0) {
        res.json({ data: [] });
        return;
      }
      let request = supabase
        .from('fulfillment_requests')
        .select(
          'id, reseller_profile_id, reseller_order_reference, destination_type, packaging_mode, status, delivery_net_minor, vat_minor, grand_gross_minor, delivery_payment_status, delivery_collection_timing, currency_code, submitted_at, created_at, fulfillment_recipients(recipient_name, city, postal_code, country_code), fulfillment_items(quantity, product_name_snapshot), fulfillment_charges(charge_type, description, gross_amount_minor), shipments(tracking_number, status)',
        )
        .order('created_at', { ascending: false });
      if (scoped) request = request.in('id', scoped);
      else if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      if (query.status) request = request.eq('status', query.status);
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Fulfillment requests could not be loaded.');
      res.json({ data: (data ?? []).map((row) => presentFulfillment(row)) });
    }),
  );

  router.get(
    '/fulfillment-requests/:id',
    auth,
    requirePermission('fulfillment.read'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      if (!z.string().uuid().safeParse(req.params.id).success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.');
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('fulfillment_requests')
        .select(
          'id, reseller_profile_id, reseller_order_reference, destination_type, packaging_mode, special_instructions, status, delivery_net_minor, vat_minor, grand_gross_minor, delivery_payment_status, delivery_collection_timing, currency_code, submitted_at, created_at, fulfillment_recipients(recipient_name, phone, phone_alt, line1, line2, city, region, postal_code, country_code, delivery_instructions), fulfillment_items(quantity, product_name_snapshot, sku_snapshot, variant_name_snapshot), fulfillment_charges(charge_type, charge_status, description, net_amount_minor, vat_amount_minor, gross_amount_minor), shipments(id, tracking_number, status)',
        )
        .eq('id', req.params.id)
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The fulfillment request could not be loaded.');
      if (!data || !(await canReadRequest(env, actor, data.id, data.reseller_profile_id))) {
        throw new AppError(404, 'NOT_FOUND', 'Fulfillment request not found.');
      }
      res.json({ data: presentFulfillment(data, true) });
    }),
  );

  router.get(
    '/fulfillment-requests/:id/packing-slip',
    auth,
    requirePermission('fulfillment.read'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const id = uuidParam(req.params.id);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('fulfillment_requests')
        .select(
          'id, reseller_profile_id, reseller_order_reference, destination_type, brand_name_snapshot, branding_details_snapshot, logo_storage_path_snapshot, fulfillment_recipients(recipient_name, phone, line1, line2, city, region, postal_code, country_code, delivery_instructions), fulfillment_items(product_name_snapshot, quantity)',
        )
        .eq('id', id)
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The parcel could not be loaded.');
      if (!data || !(await canReadRequest(env, actor, data.id, data.reseller_profile_id))) {
        throw new AppError(404, 'NOT_FOUND', 'Fulfillment request not found.');
      }
      res.json({ data: packingSlip(data) });
    }),
  );

  router.post(
    '/fulfillment-requests/:id/transition',
    auth,
    requirePermission('fulfillment.transition'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const id = uuidParam(req.params.id);
      const body = fulfillmentTransitionSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('transition_fulfillment', {
        p_request_id: id,
        p_actor_profile_id: actor.profileId,
        p_to_status: body.toStatus,
        p_note: body.note,
      });
      if (error) throwRpc(error);
      const payload = { data };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 200, payload, res);
    }),
  );

  router.post(
    '/fulfillment-requests/:id/shipment',
    auth,
    requirePermission('fulfillment.transition'),
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = shipmentWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const existingRequest = await supabase.from('fulfillment_requests').select('id').eq('id', id).maybeSingle();
      if (existingRequest.error) throw new AppError(409, 'CONFLICT', 'The shipment could not be saved.');
      if (!existingRequest.data) throw new AppError(404, 'NOT_FOUND', 'Fulfillment request not found.');
      const existing = await supabase
        .from('shipments')
        .select('id')
        .eq('fulfillment_request_id', id)
        .order('created_at', { ascending: true })
        .limit(1);
      if (existing.error) throw new AppError(409, 'CONFLICT', 'The shipment could not be saved.');
      const current = existing.data?.[0];
      const saved = current
        ? await supabase
            .from('shipments')
            .update({
              tracking_number: body.trackingNumber,
              courier_id: body.courierId ?? null,
              shipping_method_id: body.shippingMethodId ?? null,
            })
            .eq('id', current.id)
            .select('id, tracking_number, status')
            .single()
        : await supabase
            .from('shipments')
            .insert({
              fulfillment_request_id: id,
              tracking_number: body.trackingNumber,
              courier_id: body.courierId ?? null,
              shipping_method_id: body.shippingMethodId ?? null,
              status: 'ready',
            })
            .select('id, tracking_number, status')
            .single();
      if (saved.error || !saved.data) throw new AppError(409, 'CONFLICT', 'The shipment could not be saved.');
      res.status(current ? 200 : 201).json({
        data: {
          id: saved.data.id,
          trackingNumber: saved.data.tracking_number,
          status: saved.data.status,
          dispatched: false,
        },
      });
    }),
  );

  router.post(
    '/shipments/:id/events',
    auth,
    requirePermission('fulfillment.transition'),
    asyncRoute(async (req, res) => {
      const id = uuidParam(req.params.id);
      const body = shipmentEventSchema.parse(req.body);
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      const shipment = await supabase.from('shipments').select('id, status').eq('id', id).maybeSingle();
      if (shipment.error) throw new AppError(409, 'CONFLICT', 'The tracking note could not be saved.');
      if (!shipment.data) throw new AppError(404, 'NOT_FOUND', 'Shipment not found.');
      const { data, error } = await supabase
        .from('shipment_events')
        .insert({
          shipment_id: id,
          status: shipment.data.status,
          description: body.description,
          actor_profile_id: actor.profileId,
          source: 'staff',
        })
        .select('id, status, description, happened_at')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The tracking note could not be saved.');
      res.status(201).json({
        data: { id: data.id, status: data.status, description: data.description, happenedAt: data.happened_at },
      });
    }),
  );

  router.post(
    '/fulfillment-requests',
    auth,
    requirePermission('fulfillment.create'),
    requireTradingReseller,
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = fulfillmentCreateSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const recipient = body.recipient;
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('create_fulfillment_request', {
        p_reseller_profile_id: actor.reseller!.id,
        p_actor_profile_id: actor.profileId,
        p_order_reference: body.resellerOrderReference,
        p_destination_type: body.destinationType,
        p_reseller_address_id: body.destinationType === 'reseller_address' ? body.resellerAddressId : null,
        p_shipping_method_id: body.shippingMethodId,
        p_special_instructions: body.specialInstructions ?? null,
        p_recipient: {
          recipient_name: recipient?.recipientName ?? '',
          phone: recipient?.phone ?? '',
          phone_alt: recipient?.phoneAlt ?? '',
          line1: recipient?.line1 ?? '',
          line2: recipient?.line2 ?? '',
          city: recipient?.city ?? '',
          region: recipient?.region ?? '',
          postal_code: recipient?.postalCode ?? '',
          country_code: recipient?.countryCode ?? 'GB',
          delivery_instructions: recipient?.deliveryInstructions ?? '',
        },
        p_items: body.items.map((item) => ({
          allocation_id: item.allocationId,
          quantity: item.quantity,
        })),
        p_seen_gross_minor: body.seenGrossMinor,
      });
      if (error) throwRpc(error);
      const payload = { data };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  return router;
}

async function warehouseRequestIds(env: ApiEnv, actor: Actor) {
  if (actor.permissions.includes('admin.access') || !actor.permissions.includes('warehouse.access')) return null;
  return assignedFulfillmentIds(env, actor.profileId);
}

async function canReadRequest(env: ApiEnv, actor: Actor, requestId: string, resellerProfileId: string) {
  if (actor.permissions.includes('admin.access')) return true;
  if (actor.permissions.includes('warehouse.access')) {
    const ids = await assignedFulfillmentIds(env, actor.profileId);
    return ids.includes(requestId);
  }
  return resellerProfileId === actor.reseller?.id;
}

function uuidParam(value: string) {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.');
  return parsed.data;
}

function presentAllocation(row: {
  id: string;
  variant_id: string;
  warehouse_id: string;
  source: string;
  status: string;
  quantity_allocated: number;
  quantity_committed: number;
  quantity_fulfilled: number;
  quantity_released: number;
  product_variants: unknown;
}) {
  const variant = firstOf(row.product_variants as { sku: string; name: string; products: unknown } | { sku: string; name: string; products: unknown }[] | null);
  const product = variant ? firstOf(variant.products as { name: string; slug: string } | { name: string; slug: string }[] | null) : null;
  const allocated = Number(row.quantity_allocated);
  const committed = Number(row.quantity_committed);
  const fulfilled = Number(row.quantity_fulfilled);
  const released = Number(row.quantity_released);
  return {
    id: row.id,
    variantId: row.variant_id,
    warehouseId: row.warehouse_id,
    source: row.source,
    status: row.status,
    productName: product?.name ?? '',
    productSlug: product?.slug ?? '',
    sku: variant?.sku ?? '',
    variantName: variant?.name ?? '',
    quantityAllocated: allocated,
    quantityCommitted: committed,
    quantityFulfilled: fulfilled,
    quantityReleased: released,
    quantityRemaining: allocated - committed - fulfilled - released,
  };
}

function presentFulfillment(
  row: {
    id: string;
    reseller_order_reference: string;
    destination_type: string;
    packaging_mode: string;
    status: string;
    delivery_net_minor: number | null;
    vat_minor: number;
    grand_gross_minor: number | null;
    delivery_payment_status: string;
    delivery_collection_timing: string | null;
    currency_code: string;
    submitted_at: string | null;
    created_at: string;
    special_instructions?: string | null;
    fulfillment_recipients: unknown;
    fulfillment_items: unknown;
    fulfillment_charges: unknown;
    shipments?: unknown;
  },
  detail = false,
) {
  const recipients = asArray<{
    recipient_name: string;
    city?: string;
    postal_code?: string;
    country_code?: string;
    phone?: string | null;
    phone_alt?: string | null;
    line1?: string;
    line2?: string | null;
    region?: string | null;
    delivery_instructions?: string | null;
  }>(row.fulfillment_recipients);
  const recipient = recipients[0] ?? null;
  const items = asArray<{ quantity: number; product_name_snapshot: string; sku_snapshot?: string; variant_name_snapshot?: string }>(
    row.fulfillment_items,
  );
  const charges = asArray<{
    charge_type: string;
    description?: string;
    gross_amount_minor: number | null;
    charge_status?: string;
    net_amount_minor?: number | null;
    vat_amount_minor?: number | null;
  }>(row.fulfillment_charges);
  const delivery = charges.find((charge) => charge.charge_type === 'delivery') ?? null;
  const shipment = asArray<{ tracking_number: string | null; status: string }>(row.shipments)[0] ?? null;
  return {
    id: row.id,
    resellerOrderReference: row.reseller_order_reference,
    destinationType: row.destination_type,
    packagingMode: row.packaging_mode,
    status: row.status,
    currencyCode: row.currency_code,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    deliveryNetMinor: row.delivery_net_minor === null ? null : Number(row.delivery_net_minor),
    deliveryVatMinor: Number(row.vat_minor),
    deliveryGrossMinor: row.grand_gross_minor === null ? null : Number(row.grand_gross_minor),
    deliveryPaymentStatus: row.delivery_payment_status,
    deliveryCollectionTiming: row.delivery_collection_timing,
    deliveryDescription: delivery?.description ?? '',
    trackingNumber: shipment?.tracking_number ?? null,
    shipmentStatus: shipment?.status ?? null,
    recipientName: recipient?.recipient_name ?? '',
    city: recipient?.city ?? '',
    postalCode: recipient?.postal_code ?? '',
    items: items.map((item) => ({
      quantity: item.quantity,
      productName: item.product_name_snapshot,
      ...(detail ? { sku: item.sku_snapshot ?? '', variantName: item.variant_name_snapshot ?? '' } : {}),
    })),
    ...(detail
      ? {
          specialInstructions: row.special_instructions ?? null,
          recipient: recipient
            ? {
                recipientName: recipient.recipient_name,
                phone: recipient.phone ?? null,
                phoneAlt: recipient.phone_alt ?? null,
                line1: recipient.line1 ?? '',
                line2: recipient.line2 ?? null,
                city: recipient.city ?? '',
                region: recipient.region ?? null,
                postalCode: recipient.postal_code ?? '',
                countryCode: recipient.country_code ?? '',
                deliveryInstructions: recipient.delivery_instructions ?? null,
              }
            : null,
          deliveryCharge: delivery
            ? {
                status: delivery.charge_status ?? 'quoted',
                description: delivery.description ?? '',
                netMinor: Number(delivery.net_amount_minor ?? 0),
                vatMinor: Number(delivery.vat_amount_minor ?? 0),
                grossMinor: Number(delivery.gross_amount_minor ?? 0),
              }
            : null,
        }
      : {}),
  };
}

function asArray<T>(value: unknown): T[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]) as T[];
}

function firstOf<T>(value: T | T[] | null | undefined): T | null {
  return asArray<T>(value)[0] ?? null;
}
