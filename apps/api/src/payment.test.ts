import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../supabase/migrations');
const variantId = '10000000-0000-4000-8000-000000000041';
const warehouseId = '10000000-0000-4000-8000-000000000001';

async function database() {
  const db = new PGlite();
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

async function reseller(db: PGlite) {
  const user = await db.query<{ id: string }>(
    `INSERT INTO auth.users (id, email, raw_user_meta_data)
     VALUES (gen_random_uuid(), 'payer@example.com', '{"full_name":"Ada","business_name":"Ada Goods"}'::jsonb)
     RETURNING id`,
  );
  const profile = await db.query<{ id: string }>(
    `UPDATE public.reseller_profiles SET status = 'active' WHERE profile_id = $1 RETURNING id`,
    [user.rows[0].id],
  );
  return { profileId: user.rows[0].id, resellerId: profile.rows[0].id };
}

async function purchase(db: PGlite, resellerId: string, quantity: number, hold: 'active' | 'expired' | 'none') {
  const gross = 650 * quantity;
  const row = await db.query<{ id: string }>(
    `INSERT INTO public.purchases (reseller_profile_id, status, currency_code, net_minor, vat_minor, gross_minor)
     VALUES ($1, 'awaiting_payment', 'GBP', $2, 0, $2) RETURNING id`,
    [resellerId, gross],
  );
  const item = await db.query<{ id: string }>(
    `INSERT INTO public.purchase_items (
       purchase_id, variant_id, warehouse_id, quantity, wholesale_price_minor,
       net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor
     ) VALUES ($1, $2, $3, $4, 650, $5, NULL, 0, $5) RETURNING id`,
    [row.rows[0].id, variantId, warehouseId, quantity, gross],
  );
  if (hold !== 'none') {
    const expires = hold === 'active' ? `now() + interval '1 hour'` : `now() - interval '1 hour'`;
    await db.exec(
      `INSERT INTO public.purchase_payment_holds (purchase_item_id, variant_id, warehouse_id, quantity, status, expires_at)
       VALUES ('${item.rows[0].id}', '${variantId}', '${warehouseId}', ${quantity}, 'active', ${expires})`,
    );
  }
  return { purchaseId: row.rows[0].id, gross };
}

test('a full payment allocates only while the checkout hold is active', async () => {
  const db = await database();
  const owner = await reseller(db);
  await db.query(
    `UPDATE public.inventory_balances SET payment_hold_quantity = 4 WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  const live = await purchase(db, owner.resellerId, 4, 'active');
  const late = await purchase(db, owner.resellerId, 1, 'expired');
  const missing = await purchase(db, owner.resellerId, 1, 'none');
  const short = await purchase(db, owner.resellerId, 2, 'active');

  await db.query(
    `INSERT INTO public.fulfillment_requests (
       reseller_profile_id, reseller_order_reference, destination_type, packaging_mode, status,
       delivery_net_minor, delivery_payment_status, vat_minor, grand_gross_minor
     ) VALUES ($1, 'ORD-PAY', 'end_customer', 'reseller_branded', 'pending', 500, 'quoted_unpaid', 0, 500)`,
    [owner.resellerId],
  );

  const paid = await db.query<{
    result: { allocated: boolean; purchaseStatus: string; paymentStatus: string; refundStatus: string | null };
  }>(
    `SELECT public.apply_verified_wholesale_payment($1, $2, 'pay-live', true, NULL) AS result`,
    [live.purchaseId, live.gross],
  );
  assert.equal(paid.rows[0].result.allocated, true);
  assert.equal(paid.rows[0].result.purchaseStatus, 'confirmed');
  assert.equal(paid.rows[0].result.paymentStatus, 'paid');
  assert.equal(paid.rows[0].result.refundStatus, null);

  const stock = await db.query<{ payment_hold_quantity: number; allocated_quantity: number; quantity_allocated: number }>(
    `SELECT b.payment_hold_quantity, b.allocated_quantity, a.quantity_allocated
     FROM public.inventory_balances b
     JOIN public.stock_allocations a ON a.variant_id = b.variant_id
     WHERE b.warehouse_id = $1 AND a.purchase_item_id IN (
       SELECT id FROM public.purchase_items WHERE purchase_id = $2
     )`,
    [warehouseId, live.purchaseId],
  );
  assert.equal(stock.rows[0].payment_hold_quantity, 0);
  assert.equal(stock.rows[0].allocated_quantity, 4);
  assert.equal(stock.rows[0].quantity_allocated, 4);

  const lines = await db.query<{ line_type: string }>(
    `SELECT line_type FROM public.invoice_lines WHERE invoice_id = (
       SELECT id FROM public.invoices WHERE purchase_id = $1 AND status = 'paid'
     )`,
    [live.purchaseId],
  );
  assert.deepEqual(lines.rows.map((row) => row.line_type), ['product']);

  const delivery = await db.query<{ delivery_payment_status: string }>(
    `SELECT delivery_payment_status FROM public.fulfillment_requests WHERE reseller_order_reference = 'ORD-PAY'`,
  );
  assert.equal(delivery.rows[0].delivery_payment_status, 'quoted_unpaid');

  const replay = await db.query<{ result: { replay: boolean; allocated: boolean } }>(
    `SELECT public.apply_verified_wholesale_payment($1, $2, 'pay-live', true, NULL) AS result`,
    [live.purchaseId, live.gross],
  );
  assert.equal(replay.rows[0].result.replay, true);
  assert.equal(replay.rows[0].result.allocated, true);
  const allocations = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.stock_allocations`);
  assert.equal(allocations.rows[0].count, 1);

  await assert.rejects(
    () => db.query(`SELECT public.apply_verified_wholesale_payment($1, 100, 'pay-short', true, NULL)`, [short.purchaseId]),
    /full wholesale total/,
  );

  const capturedLate = await db.query<{ result: { allocated: boolean; purchaseStatus: string; refundStatus: string } }>(
    `SELECT public.apply_verified_wholesale_payment($1, 650, 'pay-late', true, NULL) AS result`,
    [late.purchaseId],
  );
  assert.equal(capturedLate.rows[0].result.allocated, false);
  assert.equal(capturedLate.rows[0].result.purchaseStatus, 'refund_required');
  assert.equal(capturedLate.rows[0].result.refundStatus, 'required');

  const voided = await db.query<{ result: { allocated: boolean; voided: boolean; refundStatus: string | null } }>(
    `SELECT public.apply_verified_wholesale_payment($1, 650, 'pay-void', false, NULL) AS result`,
    [missing.purchaseId],
  );
  assert.equal(voided.rows[0].result.allocated, false);
  assert.equal(voided.rows[0].result.voided, true);
  assert.equal(voided.rows[0].result.refundStatus, null);
  const still = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.stock_allocations`);
  assert.equal(still.rows[0].count, 1);

  const adjustment = await db.query<{ result: { amountMinor: number } }>(
    `SELECT public.record_staff_adjustment($1, $2, NULL, -500, 'Goodwill credit') AS result`,
    [owner.profileId, short.purchaseId],
  );
  assert.equal(adjustment.rows[0].result.amountMinor, -500);
  const adjustmentLine = await db.query<{ line_type: string }>(
    `SELECT line_type FROM public.invoice_lines WHERE reference_type = 'adjustment'`,
  );
  assert.equal(adjustmentLine.rows[0].line_type, 'adjustment');
  const unchanged = await db.query<{ status: string }>(`SELECT status FROM public.purchases WHERE id = $1`, [short.purchaseId]);
  assert.equal(unchanged.rows[0].status, 'awaiting_payment');
  const rules = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.charge_rules`);
  assert.equal(rules.rows[0].count, 0);

  await assert.rejects(
    () => db.query(`SELECT public.record_staff_adjustment($1, $2, NULL, -100, '   ')`, [owner.profileId, short.purchaseId]),
    /reason is required/i,
  );

  await db.close();
});

test('a checkout hold moves stock and UK tracked has no price', async () => {
  const db = await database();
  const owner = await reseller(db);
  const created = await db.query<{ result: { id: string; grossMinor: number } }>(
    `SELECT public.create_purchase($1, $2, NULL, 2, NULL) AS result`,
    [owner.resellerId, variantId],
  );
  const purchaseId = created.rows[0].result.id;
  assert.equal(Number(created.rows[0].result.grossMinor), 1300);

  const started = await db.query<{ result: { grossMinor: number; reused: boolean } }>(
    `SELECT public.start_wholesale_checkout($1, $2) AS result`,
    [owner.resellerId, purchaseId],
  );
  assert.equal(Number(started.rows[0].result.grossMinor), 1300);
  assert.equal(started.rows[0].result.reused, false);

  const held = await db.query<{ payment_hold_quantity: number }>(
    `SELECT payment_hold_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  assert.equal(held.rows[0].payment_hold_quantity, 2);
  const allocations = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.stock_allocations`);
  assert.equal(allocations.rows[0].count, 0);
  const purchaseRow = await db.query<{ status: string }>(`SELECT status FROM public.purchases WHERE id = $1`, [purchaseId]);
  assert.equal(purchaseRow.rows[0].status, 'awaiting_payment');

  await db.query(`SELECT public.release_wholesale_checkout($1, 'cancelled')`, [purchaseId]);
  const released = await db.query<{ payment_hold_quantity: number }>(
    `SELECT payment_hold_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  assert.equal(released.rows[0].payment_hold_quantity, 0);

  const method = await db.query<{ name: string }>(`SELECT name FROM public.shipping_methods WHERE code = 'uk-tracked'`);
  assert.equal(method.rows[0].name, 'UK tracked');
  const rules = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.charge_rules`);
  assert.equal(rules.rows[0].count, 0);
  await db.close();
});
