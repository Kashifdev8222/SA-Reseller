import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { getServiceClient } from '../../lib/supabase.js';
import { asyncRoute, requireAuth, requirePermission, type Actor, type AuthResolver } from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

export function platformRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/notifications',
    auth,
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('notifications')
        .select('id, type, title, body, reference_type, reference_id, read_at, created_at')
        .eq('profile_id', actor.profileId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new AppError(409, 'CONFLICT', 'Notices could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          referenceType: row.reference_type,
          referenceId: row.reference_id,
          readAt: row.read_at,
          createdAt: row.created_at,
        })),
      });
    }),
  );

  router.post(
    '/notifications/:id/read',
    auth,
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.');
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id.data)
        .eq('profile_id', actor.profileId)
        .select('id, read_at')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The notice could not be marked read.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Notice not found.');
      res.json({ data: { id: data.id, readAt: data.read_at } });
    }),
  );

  router.get(
    '/reports/overview',
    auth,
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      if (!actor.reseller) throw new AppError(404, 'NOT_FOUND', 'No reseller account is on this sign-in.');
      const supabase = getServiceClient(env);
      const allocations = await supabase
        .from('stock_allocations')
        .select('id', { count: 'exact', head: true })
        .eq('reseller_profile_id', actor.reseller.id)
        .in('status', ['active', 'partially_fulfilled']);
      const openFulfillments = await supabase
        .from('fulfillment_requests')
        .select('id', { count: 'exact', head: true })
        .eq('reseller_profile_id', actor.reseller.id)
        .not('status', 'in', '(delivered,returned,cancelled)');
      const balance = await supabase
        .from('reseller_transactions')
        .select('balance_after_minor')
        .eq('reseller_profile_id', actor.reseller.id)
        .order('occurred_at', { ascending: false })
        .limit(1);
      if (allocations.error || openFulfillments.error || balance.error) {
        throw new AppError(409, 'CONFLICT', 'The overview could not be loaded.');
      }
      res.json({
        data: {
          openAllocations: allocations.count ?? 0,
          openFulfillments: openFulfillments.count ?? 0,
          amountDueMinor: Number(balance.data?.[0]?.balance_after_minor ?? 0),
        },
      });
    }),
  );

  router.get(
    '/admin/reports/overview',
    auth,
    requirePermission('report.admin'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const [stock, reservations, awaiting, confirmed, fulfillments, payments] = await Promise.all([
        supabase.from('inventory_balances').select('on_hand'),
        supabase.from('reservations').select('id', { count: 'exact', head: true }).in('status', ['active', 'in_checkout']),
        supabase.from('purchases').select('id', { count: 'exact', head: true }).eq('status', 'awaiting_payment'),
        supabase.from('purchases').select('id', { count: 'exact', head: true }).eq('status', 'confirmed'),
        supabase.from('fulfillment_requests').select('status'),
        supabase.from('payments').select('amount_minor').eq('status', 'paid'),
      ]);
      if (stock.error || reservations.error || awaiting.error || confirmed.error || fulfillments.error || payments.error) {
        throw new AppError(409, 'CONFLICT', 'The admin overview could not be loaded.');
      }
      res.json({
        data: {
          stockOnHand: (stock.data ?? []).reduce((sum, row) => sum + Number(row.on_hand), 0),
          openReservations: reservations.count ?? 0,
          purchasesAwaitingPayment: awaiting.count ?? 0,
          purchasesConfirmed: confirmed.count ?? 0,
          fulfillmentByStatus: countStatuses(fulfillments.data ?? []),
          recordedRevenueMinor: (payments.data ?? []).reduce((sum, row) => sum + Number(row.amount_minor), 0),
        },
      });
    }),
  );

  router.get(
    '/warehouse/reports/overview',
    auth,
    requirePermission('report.warehouse'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      const ids = actor.permissions.includes('admin.access')
        ? null
        : await assignedFulfillmentIds(env, actor.profileId);
      if (ids && ids.length === 0) {
        res.json({ data: { fulfillmentByStatus: {} } });
        return;
      }
      let request = supabase.from('fulfillment_requests').select('status');
      if (ids) request = request.in('id', ids);
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'The warehouse overview could not be loaded.');
      res.json({ data: { fulfillmentByStatus: countStatuses(data ?? []) } });
    }),
  );

  router.get(
    '/admin/activity',
    auth,
    requirePermission('audit.read'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('activity_logs')
        .select('id, action, entity_type, entity_id, created_at')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new AppError(409, 'CONFLICT', 'The activity log could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          action: row.action,
          entityType: row.entity_type,
          entityId: row.entity_id,
          createdAt: row.created_at,
        })),
      });
    }),
  );

  router.get(
    '/admin/settings/:key',
    auth,
    requirePermission('settings.manage'),
    asyncRoute(async (req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.from('platform_settings').select('key, value').eq('key', req.params.key).maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The setting could not be loaded.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Setting not found.');
      res.json({ data: { key: data.key, value: data.value } });
    }),
  );

  router.patch(
    '/admin/settings/:key',
    auth,
    requirePermission('settings.manage'),
    asyncRoute(async () => {
      throw new AppError(409, 'NOT_CONFIGURED', 'That setting stays as stored until the decision is confirmed.');
    }),
  );

  return router;
}

function countStatuses(rows: { status: string }[]) {
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  return counts;
}

export async function assignedFulfillmentIds(env: ApiEnv, profileId: string) {
  const supabase = getServiceClient(env);
  const assigned = await supabase.from('warehouse_assignments').select('warehouse_id').eq('profile_id', profileId);
  if (assigned.error) throw new AppError(409, 'CONFLICT', 'Warehouse assignments could not be loaded.');
  const warehouseIds = (assigned.data ?? []).map((row) => row.warehouse_id as string);
  if (warehouseIds.length === 0) return [];
  const visible = await supabase.rpc('fulfillment_ids_for_warehouses', { p_warehouse_ids: warehouseIds });
  if (visible.error) throw new AppError(409, 'CONFLICT', 'The warehouse queue could not be loaded.');
  return Array.isArray(visible.data) ? (visible.data as string[]) : [];
}
