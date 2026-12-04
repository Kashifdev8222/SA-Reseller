import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../supabase/migrations');
const variantId = '10000000-0000-4000-8000-000000000041';
const productId = '10000000-0000-4000-8000-000000000031';
const warehouseId = '10000000-0000-4000-8000-000000000001';

async function database() {
  const db = new PGlite();
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

async function reseller(db: PGlite, email: string, business: string) {
  const user = await db.query<{ id: string }>(
    `INSERT INTO auth.users (id, email, raw_user_meta_data)
     VALUES (gen_random_uuid(), $1, $2::jsonb)
     RETURNING id`,
    [email, JSON.stringify({ full_name: business, business_name: business })],
  );
  const profile = await db.query<{ id: string }>(
    `UPDATE public.reseller_profiles
     SET status = 'active', brand_name = $2, branding_details = 'Plain box'
     WHERE profile_id = $1
     RETURNING id`,
    [user.rows[0].id, business],
  );
  return { profileId: user.rows[0].id, resellerId: profile.rows[0].id };
}

async function paidAllocation(db: PGlite, resellerId: string, quantity: number, status = 'confirmed') {
  const purchase = await db.query<{ id: string }>(
    `INSERT INTO public.purchases (reseller_profile_id, status, currency_code, net_minor, vat_minor, gross_minor)
     VALUES ($1, $2, 'GBP', $3, 0, $3)
     RETURNING id`,
    [resellerId, status, 650 * quantity],
  );
  const item = await db.query<{ id: string }>(
    `INSERT INTO public.purchase_items (
       purchase_id, variant_id, warehouse_id, quantity, wholesale_price_minor,
       net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor
     ) VALUES ($1, $2, $3, $4, 650, $5, NULL, 0, $5)
     RETURNING id`,
    [purchase.rows[0].id, variantId, warehouseId, quantity, 650 * quantity],
  );
  const allocation = await db.query<{ id: string }>(
    `INSERT INTO public.stock_allocations (
       reseller_profile_id, purchase_item_id, variant_id, warehouse_id, source,
       quantity_allocated, quantity_committed, quantity_fulfilled, quantity_released, status
     ) VALUES ($1, $2, $3, $4, 'direct_purchase', $5, 0, 0, 0, 'active')
     RETURNING id`,
    [resellerId, item.rows[0].id, variantId, warehouseId, quantity],
  );
  return allocation.rows[0].id;
}

async function deliveryRule(db: PGlite, methodId: string, amount: number, priority = 0, product: string | null = null) {
  const definition = await db.query<{ id: string }>(
    `INSERT INTO public.charge_definitions (code, name, charge_type, currency_code)
     VALUES ($1, 'Tracked delivery', 'delivery', 'GBP')
     RETURNING id`,
    [`delivery-${priority}-${amount}-${product ?? 'any'}`],
  );
  await db.query(
    `INSERT INTO public.charge_rules (charge_definition_id, priority, product_id, shipping_method_id, calculation, amount_minor)
     VALUES ($1, $2, $3, $4, 'flat', $5)`,
    [definition.rows[0].id, priority, product, methodId, amount],
  );
}

function lines(quantity: number) {
  return JSON.stringify([{ variant_id: variantId, warehouse_id: warehouseId, quantity }]);
}

test('a fulfillment request stores the recipient and the delivery charge that was shown', async () => {
  const db = await database();
  const owner = await reseller(db, 'owner@example.com', 'Ada Goods');
  const other = await reseller(db, 'other@example.com', 'Other Goods');
  const method = await db.query<{ id: string }>(
    `INSERT INTO public.shipping_methods (code, name) VALUES ('tracked', 'Tracked') RETURNING id`,
  );
  const methodId = method.rows[0].id;
  await db.query(
    `UPDATE public.inventory_balances
     SET reserved_quantity = 2, payment_hold_quantity = 1, allocated_quantity = 4
     WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, variantId],
  );

  await assert.rejects(
    () => db.query(`SELECT public.quote_delivery($1::uuid, 'GB', 'SW1A 1AA', $2::jsonb)`, [methodId, lines(4)]),
    /NOT_CONFIGURED: No delivery rule matches this request/,
  );

  await deliveryRule(db, methodId, 0, 1);
  const free = await db.query<{ quote: { grossTotalMinor: number; lines: { type: string }[]; missingRules: unknown[] } }>(
    `SELECT public.quote_delivery($1::uuid, 'GB', 'SW1A 1AA', $2::jsonb) AS quote`,
    [methodId, lines(4)],
  );
  assert.equal(free.rows[0].quote.grossTotalMinor, 0);
  assert.equal(free.rows[0].quote.lines[0].type, 'delivery');
  assert.deepEqual(free.rows[0].quote.missingRules, []);

  await deliveryRule(db, methodId, 250, 5);
  await deliveryRule(db, methodId, 900, 20, productId);
  const priced = await db.query<{ quote: { grossTotalMinor: number; vatTotalMinor: number } }>(
    `SELECT public.quote_delivery($1::uuid, 'GB', 'SW1A 1AA', $2::jsonb) AS quote`,
    [methodId, lines(4)],
  );
  assert.equal(priced.rows[0].quote.grossTotalMinor, 900);
  assert.equal(priced.rows[0].quote.vatTotalMinor, 0);

  const usersBefore = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM auth.users`);
  const profilesBefore = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM public.profiles`);
  const allocationId = await paidAllocation(db, owner.resellerId, 4);
  const unpaidId = await paidAllocation(db, owner.resellerId, 2, 'awaiting_payment');
  const partialId = await paidAllocation(db, owner.resellerId, 3);
  const mismatchId = await paidAllocation(db, owner.resellerId, 1);
  const otherId = await paidAllocation(db, other.resellerId, 1);

  const recipient = {
    recipient_name: 'Jordan Customer',
    phone: '07000000000',
    line1: '1 Market Street',
    city: 'London',
    postal_code: 'SW1A 1AA',
    country_code: 'GB',
  };

  await assert.rejects(
    () =>
      db.query(`SELECT public.create_fulfillment_request($1,$2,'ORD-1','end_customer',NULL,$3,NULL,$4::jsonb,$5::jsonb,900)`, [
        owner.resellerId,
        owner.profileId,
        methodId,
        JSON.stringify(recipient),
        JSON.stringify([{ allocation_id: unpaidId, quantity: 2 }]),
      ]),
    /not paid/,
  );

  await assert.rejects(
    () =>
      db.query(`SELECT public.create_fulfillment_request($1,$2,'ORD-2','end_customer',NULL,$3,NULL,$4::jsonb,$5::jsonb,900)`, [
        owner.resellerId,
        owner.profileId,
        methodId,
        JSON.stringify(recipient),
        JSON.stringify([{ allocation_id: partialId, quantity: 1 }]),
      ]),
    /Partial fulfillment is not open/,
  );
  const partial = await db.query<{ quantity_committed: number }>(
    `SELECT quantity_committed FROM public.stock_allocations WHERE id = $1`,
    [partialId],
  );
  assert.equal(partial.rows[0].quantity_committed, 0);

  await assert.rejects(
    () =>
      db.query(`SELECT public.create_fulfillment_request($1,$2,'ORD-3','end_customer',NULL,$3,NULL,$4::jsonb,$5::jsonb,1)`, [
        owner.resellerId,
        owner.profileId,
        methodId,
        JSON.stringify(recipient),
        JSON.stringify([{ allocation_id: mismatchId, quantity: 1 }]),
      ]),
    /delivery charge changed/,
  );
  const mismatch = await db.query<{ quantity_committed: number }>(
    `SELECT quantity_committed FROM public.stock_allocations WHERE id = $1`,
    [mismatchId],
  );
  assert.equal(mismatch.rows[0].quantity_committed, 0);

  await assert.rejects(
    () =>
      db.query(`SELECT public.create_fulfillment_request($1,$2,'ORD-4','end_customer',NULL,$3,NULL,$4::jsonb,$5::jsonb,900)`, [
        owner.resellerId,
        owner.profileId,
        methodId,
        JSON.stringify(recipient),
        JSON.stringify([{ allocation_id: otherId, quantity: 1 }]),
      ]),
    /FORBIDDEN/,
  );

  const created = await db.query<{
    result: {
      status: string;
      packagingMode: string;
      delivery: { grossMinor: number; paymentStatus: string; collectionTiming: string | null };
      recipient: { recipientName: string };
    };
  }>(
    `SELECT public.create_fulfillment_request($1,$2,'ORD-100','end_customer',NULL,$3,'Leave at the desk',$4::jsonb,$5::jsonb,900) AS result`,
    [owner.resellerId, owner.profileId, methodId, JSON.stringify(recipient), JSON.stringify([{ allocation_id: allocationId, quantity: 4 }])],
  );
  assert.equal(created.rows[0].result.status, 'pending');
  assert.equal(created.rows[0].result.packagingMode, 'reseller_branded');
  assert.equal(created.rows[0].result.delivery.grossMinor, 900);
  assert.equal(created.rows[0].result.delivery.paymentStatus, 'quoted_unpaid');
  assert.equal(created.rows[0].result.delivery.collectionTiming, null);
  assert.equal(created.rows[0].result.recipient.recipientName, 'Jordan Customer');

  const stored = await db.query<{
    reference: string;
    brand: string | null;
    packaging: string;
    committed: number;
    charge: number;
    charge_status: string;
    users: number;
    profiles: number;
    reserved_quantity: number;
    payment_hold_quantity: number;
  }>(
    `SELECT r.reseller_order_reference AS reference,
            r.brand_name_snapshot AS brand,
            r.packaging_mode AS packaging,
            a.quantity_committed AS committed,
            c.gross_amount_minor AS charge,
            c.charge_status,
            (SELECT count(*)::int FROM auth.users) AS users,
            (SELECT count(*)::int FROM public.profiles) AS profiles,
            b.reserved_quantity,
            b.payment_hold_quantity
     FROM public.fulfillment_requests r
     JOIN public.fulfillment_items i ON i.fulfillment_request_id = r.id
     JOIN public.stock_allocations a ON a.id = i.stock_allocation_id
     JOIN public.fulfillment_charges c ON c.fulfillment_request_id = r.id
     JOIN public.inventory_balances b ON b.variant_id = a.variant_id AND b.warehouse_id = a.warehouse_id
     WHERE a.id = $1`,
    [allocationId],
  );
  assert.equal(stored.rows[0].reference, 'ORD-100');
  assert.equal(stored.rows[0].brand, 'Ada Goods');
  assert.equal(stored.rows[0].packaging, 'reseller_branded');
  assert.equal(stored.rows[0].committed, 4);
  assert.equal(Number(stored.rows[0].charge), 900);
  assert.equal(stored.rows[0].charge_status, 'quoted');
  assert.equal(stored.rows[0].users, usersBefore.rows[0].count);
  assert.equal(stored.rows[0].profiles, profilesBefore.rows[0].count);
  assert.equal(stored.rows[0].reserved_quantity, 2);
  assert.equal(stored.rows[0].payment_hold_quantity, 1);

  await assert.rejects(
    () =>
      db.query(`SELECT public.create_fulfillment_request($1,$2,'ORD-101','end_customer',NULL,$3,NULL,$4::jsonb,$5::jsonb,900)`, [
        owner.resellerId,
        owner.profileId,
        methodId,
        JSON.stringify(recipient),
        JSON.stringify([{ allocation_id: allocationId, quantity: 4 }]),
      ]),
    /INSUFFICIENT_STOCK/,
  );

  const address = await db.query<{ id: string }>(
    `INSERT INTO public.reseller_addresses (reseller_profile_id, recipient_name, line1, city, postal_code, country_code)
     VALUES ($1, 'Ada Reseller', '9 Warehouse Lane', 'Leeds', 'LS1 1AA', 'GB')
     RETURNING id`,
    [owner.resellerId],
  );
  const ownStock = await paidAllocation(db, owner.resellerId, 1);
  const toReseller = await db.query<{ result: { packagingMode: string; recipient: { recipientName: string } } }>(
    `SELECT public.create_fulfillment_request($1,$2,'ORD-200','reseller_address',$3,$4,NULL,'{}'::jsonb,$5::jsonb,900) AS result`,
    [owner.resellerId, owner.profileId, address.rows[0].id, methodId, JSON.stringify([{ allocation_id: ownStock, quantity: 1 }])],
  );
  assert.equal(toReseller.rows[0].result.packagingMode, 'operational');
  assert.equal(toReseller.rows[0].result.recipient.recipientName, 'Ada Reseller');
  const brand = await db.query<{ brand_name_snapshot: string | null }>(
    `SELECT brand_name_snapshot FROM public.fulfillment_requests WHERE reseller_order_reference = 'ORD-200'`,
  );
  assert.equal(brand.rows[0].brand_name_snapshot, null);

  await db.close();
});
