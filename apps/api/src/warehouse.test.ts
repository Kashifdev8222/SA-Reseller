import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../supabase/migrations');
const variantId = '10000000-0000-4000-8000-000000000041';
const warehouseId = '10000000-0000-4000-8000-000000000001';
const steps = [
  'confirmed',
  'ready_for_picking',
  'picking',
  'picked',
  'packing',
  'packed',
  'ready_for_dispatch',
  'dispatched',
];

async function database() {
  const db = new PGlite();
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

async function reseller(db: PGlite, email: string) {
  const user = await db.query<{ id: string }>(
    `INSERT INTO auth.users (id, email, raw_user_meta_data)
     VALUES (gen_random_uuid(), $1, '{"full_name":"Ada","business_name":"Ada Goods"}'::jsonb)
     RETURNING id`,
    [email],
  );
  const profile = await db.query<{ id: string }>(
    `UPDATE public.reseller_profiles SET status = 'active' WHERE profile_id = $1 RETURNING id`,
    [user.rows[0].id],
  );
  return { profileId: user.rows[0].id, resellerId: profile.rows[0].id };
}

async function requestFor(db: PGlite, owner: { profileId: string; resellerId: string }, reference: string) {
  const purchase = await db.query<{ id: string }>(
    `INSERT INTO public.purchases (reseller_profile_id, status, currency_code, net_minor, vat_minor, gross_minor)
     VALUES ($1, 'confirmed', 'GBP', 1300, 0, 1300) RETURNING id`,
    [owner.resellerId],
  );
  const item = await db.query<{ id: string }>(
    `INSERT INTO public.purchase_items (
       purchase_id, variant_id, warehouse_id, quantity, wholesale_price_minor,
       net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor
     ) VALUES ($1, $2, $3, 2, 650, 1300, NULL, 0, 1300) RETURNING id`,
    [purchase.rows[0].id, variantId, warehouseId],
  );
  const allocation = await db.query<{ id: string }>(
    `INSERT INTO public.stock_allocations (
       reseller_profile_id, purchase_item_id, variant_id, warehouse_id, source,
       quantity_allocated, quantity_committed, status
     ) VALUES ($1, $2, $3, $4, 'direct_purchase', 2, 2, 'active') RETURNING id`,
    [owner.resellerId, item.rows[0].id, variantId, warehouseId],
  );
  const request = await db.query<{ id: string }>(
    `INSERT INTO public.fulfillment_requests (
       reseller_profile_id, reseller_order_reference, destination_type, packaging_mode, status,
       delivery_net_minor, delivery_payment_status, vat_minor, grand_gross_minor
     ) VALUES ($1, $2, 'end_customer', 'reseller_branded', 'pending', 0, 'quoted_unpaid', 0, 0)
     RETURNING id`,
    [owner.resellerId, reference],
  );
  await db.query(
    `INSERT INTO public.fulfillment_items (
       fulfillment_request_id, stock_allocation_id, variant_id, quantity,
       product_name_snapshot, sku_snapshot, variant_name_snapshot,
       wholesale_net_minor, vat_amount_minor, wholesale_gross_minor
     ) VALUES ($1, $2, $3, 2, 'Stoneware mug', 'MUG-STONE', 'Default', 1300, 0, 1300)`,
    [request.rows[0].id, allocation.rows[0].id, variantId],
  );
  await db.query(
    `INSERT INTO public.fulfillment_recipients (
       fulfillment_request_id, recipient_name, line1, city, postal_code, country_code
     ) VALUES ($1, 'Jordan Customer', '1 High Street', 'London', 'E1 1AA', 'GB')`,
    [request.rows[0].id],
  );
  return request.rows[0].id;
}

test('warehouse status follows the allowed steps and dispatch moves stock', async () => {
  const db = await database();
  const owner = await reseller(db, 'warehouse@example.com');
  await db.query(
    `UPDATE public.inventory_balances
     SET allocated_quantity = allocated_quantity + 4
     WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  const before = await db.query<{ on_hand: number; allocated_quantity: number }>(
    `SELECT on_hand, allocated_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  const first = await requestFor(db, owner, 'ORD-1');
  const second = await requestFor(db, owner, 'ORD-2');

  await assert.rejects(
    () => db.query(`SELECT public.transition_fulfillment($1, $2, 'dispatched', 'Skip')`, [first, owner.profileId]),
    /INVALID_STATUS/,
  );
  await assert.rejects(
    () => db.query(`SELECT public.transition_fulfillment($1, $2, 'cancelled', 'Stop')`, [first, owner.profileId]),
    /Cancellation is not open yet/,
  );

  for (const status of steps) {
    await db.query(`SELECT public.transition_fulfillment($1, $2, $3, 'Checked')`, [first, owner.profileId, status]);
  }

  const moved = await db.query<{ status: string; quantity_fulfilled: number; quantity_committed: number }>(
    `SELECT fr.status, a.quantity_fulfilled, a.quantity_committed
     FROM public.fulfillment_requests fr
     JOIN public.fulfillment_items fi ON fi.fulfillment_request_id = fr.id
     JOIN public.stock_allocations a ON a.id = fi.stock_allocation_id
     WHERE fr.id = $1`,
    [first],
  );
  assert.equal(moved.rows[0].status, 'dispatched');
  assert.equal(moved.rows[0].quantity_fulfilled, 2);
  assert.equal(moved.rows[0].quantity_committed, 0);

  const stock = await db.query<{ on_hand: number; allocated_quantity: number }>(
    `SELECT on_hand, allocated_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  assert.equal(stock.rows[0].on_hand, before.rows[0].on_hand - 2);
  assert.equal(stock.rows[0].allocated_quantity, before.rows[0].allocated_quantity - 2);

  await db.query(`SELECT public.transition_fulfillment($1, $2, 'failed_delivery', 'Nobody home')`, [first, owner.profileId]);
  const missed = await db.query<{ charge_status: string; delivery_payment_status: string }>(
    `SELECT c.charge_status, fr.delivery_payment_status
     FROM public.fulfillment_charges c
     JOIN public.fulfillment_requests fr ON fr.id = c.fulfillment_request_id
     WHERE c.fulfillment_request_id = $1 AND c.charge_type = 'failed_delivery'`,
    [first],
  );
  assert.equal(missed.rows[0].charge_status, 'not_configured');
  assert.equal(missed.rows[0].delivery_payment_status, 'quoted_unpaid');
  const noInvoice = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM public.invoices WHERE fulfillment_request_id = $1`,
    [first],
  );
  assert.equal(noInvoice.rows[0].count, 0);
  const held = await db.query<{ on_hand: number }>(
    `SELECT on_hand FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );
  assert.equal(held.rows[0].on_hand, stock.rows[0].on_hand);

  const definition = await db.query<{ id: string }>(
    `INSERT INTO public.charge_definitions (code, name, charge_type)
     VALUES ('fail-flat', 'Failed delivery', 'failed_delivery') RETURNING id`,
  );
  await db.query(
    `INSERT INTO public.charge_rules (charge_definition_id, calculation, amount_minor)
     VALUES ($1, 'flat', 250)`,
    [definition.rows[0].id],
  );

  for (const status of steps) {
    await db.query(`SELECT public.transition_fulfillment($1, $2, $3, 'Checked')`, [second, owner.profileId, status]);
  }
  const charged = await db.query<{ result: { failedDeliveryCharged: boolean } }>(
    `SELECT public.transition_fulfillment($1, $2, 'failed_delivery', 'Refused') AS result`,
    [second, owner.profileId],
  );
  assert.equal(charged.rows[0].result.failedDeliveryCharged, true);
  const line = await db.query<{ line_type: string; line_gross_minor: string }>(
    `SELECT line_type, line_gross_minor
     FROM public.invoice_lines
     WHERE reference_id = $1`,
    [second],
  );
  assert.equal(line.rows[0].line_type, 'failed_delivery');
  assert.equal(Number(line.rows[0].line_gross_minor), 250);

  await db.query(`SELECT public.transition_fulfillment($1, $2, 'returned', 'Back with the courier')`, [second, owner.profileId]);
  const afterReturn = await db.query<{ on_hand: number; status: string }>(
    `SELECT b.on_hand, fr.status
     FROM public.inventory_balances b
     JOIN public.fulfillment_requests fr ON fr.id = $3
     WHERE b.warehouse_id = $1 AND b.variant_id = $2`,
    [warehouseId, variantId, second],
  );
  assert.equal(afterReturn.rows[0].status, 'returned');
  assert.equal(afterReturn.rows[0].on_hand, before.rows[0].on_hand - 4);

  await db.close();
});
