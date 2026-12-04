import { staffAdjustmentSchema } from '@sa/contracts';
import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { beginIdempotency, finishIdempotency } from '../../lib/idempotency.js';
import { throwRpc } from '../../lib/rpc.js';
import { getServiceClient } from '../../lib/supabase.js';
import { asyncRoute, requireAuth, requirePermission, type Actor, type AuthResolver } from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

export function financeRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/payments',
    auth,
    requirePermission('payment.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      let request = supabase
        .from('payments')
        .select('id, purchase_id, fulfillment_request_id, amount_minor, currency_code, status, paid_at, created_at')
        .order('created_at', { ascending: false });
      if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Payments could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          purchaseId: row.purchase_id,
          fulfillmentRequestId: row.fulfillment_request_id,
          amountMinor: Number(row.amount_minor),
          currencyCode: row.currency_code,
          status: row.status,
          paidAt: row.paid_at,
          createdAt: row.created_at,
        })),
      });
    }),
  );

  router.get(
    '/invoices',
    auth,
    requirePermission('invoice.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      let request = supabase
        .from('invoices')
        .select('id, number, status, net_minor, vat_minor, gross_minor, currency_code, issued_at, vat_registered_snapshot')
        .order('issued_at', { ascending: false });
      if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'Invoices could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          number: row.number,
          status: row.status,
          netMinor: Number(row.net_minor),
          vatMinor: Number(row.vat_minor),
          grossMinor: Number(row.gross_minor),
          currencyCode: row.currency_code,
          issuedAt: row.issued_at,
          vatRegistered: row.vat_registered_snapshot,
        })),
      });
    }),
  );

  router.get(
    '/invoices/:id',
    auth,
    requirePermission('invoice.read'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const id = uuidParam(req.params.id);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('invoices')
        .select(
          'id, reseller_profile_id, number, status, net_minor, vat_minor, gross_minor, currency_code, price_entry_mode, vat_registered_snapshot, vat_number_snapshot, issued_at, bill_to_snapshot, invoice_lines(line_type, description, quantity, unit_net_minor, vat_amount_minor, line_gross_minor)',
        )
        .eq('id', id)
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The invoice could not be loaded.');
      if (!data || (!actor.permissions.includes('admin.access') && data.reseller_profile_id !== actor.reseller?.id)) {
        throw new AppError(404, 'NOT_FOUND', 'Invoice not found.');
      }
      const lines = Array.isArray(data.invoice_lines) ? data.invoice_lines : [];
      res.json({
        data: {
          id: data.id,
          number: data.number,
          status: data.status,
          netMinor: Number(data.net_minor),
          vatMinor: Number(data.vat_minor),
          grossMinor: Number(data.gross_minor),
          currencyCode: data.currency_code,
          priceEntryMode: data.price_entry_mode,
          vatRegistered: data.vat_registered_snapshot,
          vatNumber: data.vat_number_snapshot,
          issuedAt: data.issued_at,
          billTo: data.bill_to_snapshot,
          lines: lines.map((line) => ({
            lineType: line.line_type,
            description: line.description,
            quantity: line.quantity,
            unitNetMinor: line.unit_net_minor === null ? null : Number(line.unit_net_minor),
            vatMinor: Number(line.vat_amount_minor),
            grossMinor: Number(line.line_gross_minor),
          })),
        },
      });
    }),
  );

  router.get(
    '/transactions',
    auth,
    requirePermission('payment.read'),
    asyncRoute(async (_req, res) => {
      const actor = res.locals.actor as Actor;
      const supabase = getServiceClient(env);
      let request = supabase
        .from('reseller_transactions')
        .select('id, occurred_at, entry_type, amount_minor, balance_after_minor, currency_code, reference_type')
        .order('occurred_at', { ascending: false });
      if (!actor.permissions.includes('admin.access')) {
        request = request.eq('reseller_profile_id', actor.reseller?.id ?? '00000000-0000-0000-0000-000000000000');
      }
      const { data, error } = await request;
      if (error) throw new AppError(409, 'CONFLICT', 'The statement could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({
          id: row.id,
          occurredAt: row.occurred_at,
          entryType: row.entry_type,
          amountMinor: Number(row.amount_minor),
          balanceAfterMinor: Number(row.balance_after_minor),
          currencyCode: row.currency_code,
          referenceType: row.reference_type,
        })),
      });
    }),
  );

  router.post(
    '/admin/adjustments',
    auth,
    requirePermission('payment.refund'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = staffAdjustmentSchema.parse(req.body);
      const prior = await beginIdempotency(env, req, actor.profileId, body);
      if (prior.replay) {
        res.status(prior.status).json(prior.replay);
        return;
      }
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.rpc('record_staff_adjustment', {
        p_actor_profile_id: actor.profileId,
        p_purchase_id: body.purchaseId ?? null,
        p_fulfillment_request_id: body.fulfillmentRequestId ?? null,
        p_amount_minor: body.amountMinor,
        p_reason: body.reason,
      });
      if (error) throwRpc(error);
      const payload = { data };
      await finishIdempotency(env, req, actor.profileId, prior.key, prior.requestHash, 201, payload, res);
    }),
  );

  return router;
}

function uuidParam(value: string) {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.');
  return parsed.data;
}
