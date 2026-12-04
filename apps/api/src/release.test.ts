import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { presentCard } from './modules/catalog/routes.js';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../supabase/migrations');
const warehouseId = '10000000-0000-4000-8000-000000000001';
const mugId = '10000000-0000-4000-8000-000000000041';
const toteId = '10000000-0000-4000-8000-000000000042';
const candleId = '10000000-0000-4000-8000-000000000043';

async function database() {
  const db = new PGlite();
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

test('the release checks keep stock, scope, and notices inside their rules', async () => {
  const guest = presentCard(
    {
      id: '10000000-0000-4000-8000-000000000031',
      name: 'Stoneware mug',
      slug: 'stoneware-mug',
      description: 'A mug',
      status: 'active',
      packing_notes: 'Wrap it',
      created_at: '',
      category_name: 'Home',
      category_slug: 'home',
      brand_name: 'Northloom',
      brand_slug: 'northloom',
      category_id: null,
      brand_id: null,
      wholesale_from_minor: 650,
      retail_from_minor: 1400,
      available_quantity: 48,
      image_path: null,
      primary_variant_id: mugId,
    },
    false,
  );
  assert.equal(guest.inStock, true);
  assert.equal(guest.suggestedRetailMinor, 1400);
  assert.equal('wholesaleFromMinor' in guest, false);
  assert.equal('availableQuantity' in guest, false);
  assert.equal('packingNotes' in guest, false);

  const db = await database();
  const user = await db.query<{ id: string }>(
    `INSERT INTO auth.users (id, email, raw_user_meta_data)
     VALUES (gen_random_uuid(), 'release@example.com', '{"full_name":"Ada","business_name":"Ada Goods"}'::jsonb)
     RETURNING id`,
  );
  const profileId = user.rows[0].id;
  const reseller = await db.query<{ id: string }>(
    `UPDATE public.reseller_profiles SET status = 'active' WHERE profile_id = $1 RETURNING id`,
    [profileId],
  );
  const resellerId = reseller.rows[0].id;

  await db.query(`SELECT public.create_reservation($1, $2, $3, 48, $4)`, [resellerId, mugId, warehouseId, profileId]);
  await assert.rejects(
    () => db.query(`SELECT public.create_reservation($1, $2, $3, 1, $4)`, [resellerId, mugId, warehouseId, profileId]),
    /INSUFFICIENT_STOCK/,
  );

  const first = await db.query<{ result: { id: string } }>(
    `SELECT public.create_purchase($1, $2, $3, 30, NULL) AS result`,
    [resellerId, toteId, warehouseId],
  );
  const second = await db.query<{ result: { id: string } }>(
    `SELECT public.create_purchase($1, $2, $3, 20, NULL) AS result`,
    [resellerId, toteId, warehouseId],
  );
  await db.query(`SELECT public.start_wholesale_checkout($1, $2)`, [resellerId, first.rows[0].result.id]);
  await db.query(`SELECT public.start_wholesale_checkout($1, $2)`, [resellerId, first.rows[0].result.id]);
  const heldOnce = await db.query<{ payment_hold_quantity: number }>(
    `SELECT payment_hold_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, toteId],
  );
  assert.equal(heldOnce.rows[0].payment_hold_quantity, 30);
  await assert.rejects(
    () => db.query(`SELECT public.start_wholesale_checkout($1, $2)`, [resellerId, second.rows[0].result.id]),
    /INSUFFICIENT_STOCK/,
  );

  const reserved = await db.query<{ result: { id: string } }>(
    `SELECT public.create_reservation($1, $2, $3, 2, $4) AS result`,
    [resellerId, candleId, warehouseId, profileId],
  );
  const reservationId = reserved.rows[0].result.id;
  const bought = await db.query<{ result: { id: string } }>(
    `SELECT public.create_purchase($1, $2, $3, 2, $4) AS result`,
    [resellerId, candleId, warehouseId, reservationId],
  );
  await db.query(`SELECT public.start_wholesale_checkout($1, $2)`, [resellerId, bought.rows[0].result.id]);
  await db.query(
    `UPDATE public.reservations SET expires_at = now() - interval '1 hour' WHERE id = $1`,
    [reservationId],
  );
  await db.query(`SELECT public.release_expired_reservations()`);
  const candle = await db.query<{ reserved_quantity: number; payment_hold_quantity: number }>(
    `SELECT reserved_quantity, payment_hold_quantity FROM public.inventory_balances WHERE warehouse_id = $1 AND variant_id = $2`,
    [warehouseId, candleId],
  );
  assert.equal(candle.rows[0].payment_hold_quantity, 2);
  assert.equal(candle.rows[0].reserved_quantity, 0);

  const plain = await db.query<{ result: { id: string } }>(
    `SELECT public.create_reservation($1, $2, $3, 1, $4) AS result`,
    [resellerId, '10000000-0000-4000-8000-000000000044', warehouseId, profileId],
  );
  await db.query(`UPDATE public.reservations SET expires_at = now() - interval '1 hour' WHERE id = $1`, [plain.rows[0].result.id]);
  await db.query(`SELECT public.release_expired_reservations()`);
  const notice = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM public.notifications WHERE profile_id = $1 AND type = 'reservation_expired'`,
    [profileId],
  );
  assert.equal(notice.rows[0].count > 0, true);
  const paymentNotice = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM public.notifications WHERE profile_id = $1 AND type = 'payment_requested'`,
    [profileId],
  );
  assert.equal(paymentNotice.rows[0].count > 0, true);

  const otherWarehouse = await db.query<{ id: string }>(
    `INSERT INTO public.warehouses (code, name, country_code) VALUES ('NORTH', 'North store', 'GB') RETURNING id`,
  );
  await db.query(
    `INSERT INTO public.warehouse_assignments (profile_id, warehouse_id) VALUES ($1, $2)`,
    [profileId, warehouseId],
  );
  const homeOnly = await db.query<{ ids: string[] }>(
    `SELECT public.fulfillment_ids_for_warehouses($1::uuid[]) AS ids`,
    [[warehouseId]],
  );
  const elsewhere = await db.query<{ ids: string[] }>(
    `SELECT public.fulfillment_ids_for_warehouses($1::uuid[]) AS ids`,
    [[otherWarehouse.rows[0].id]],
  );
  assert.equal(Array.isArray(homeOnly.rows[0].ids), true);
  assert.equal(elsewhere.rows[0].ids.length, 0);

  await db.close();
});
