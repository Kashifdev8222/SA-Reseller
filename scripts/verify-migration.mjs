import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');

const db = new PGlite();
const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();

for (const file of files) {
  const sql = await readFile(path.join(migrationsDir, file), 'utf8');
  await db.exec(sql);
  console.log(`applied ${file}`);
}

const policy = await db.query(
  'SELECT duration_hours FROM reservation_policies',
);
if (policy.rows.length !== 1 || policy.rows[0].duration_hours !== 72) {
  throw new Error('Expected exactly one 72-hour reservation policy');
}

const tax = await db.query(
  'SELECT country_code, currency_code, currency_symbol, locale, vat_registered, vat_number, price_entry_mode FROM tax_settings',
);
const taxRow = tax.rows[0];
if (
  tax.rows.length !== 1 ||
  taxRow.country_code !== 'GB' ||
  taxRow.currency_code !== 'GBP' ||
  taxRow.currency_symbol !== '£' ||
  taxRow.locale !== 'en-GB' ||
  taxRow.vat_registered !== false ||
  taxRow.vat_number !== null ||
  taxRow.price_entry_mode !== null
) {
  throw new Error(`Tax settings seed is wrong: ${JSON.stringify(taxRow)}`);
}

const rates = await db.query('SELECT count(*)::int AS count FROM vat_rates');
if (rates.rows[0].count !== 0) throw new Error('A VAT rate was seeded');

const rules = await db.query('SELECT count(*)::int AS count FROM charge_rules');
if (rules.rows[0].count !== 0) throw new Error('A delivery price was seeded');

const hold = await db.query(
  "SELECT value FROM platform_settings WHERE key = 'checkout_hold_minutes'",
);
if (Number(hold.rows[0].value) !== 30) throw new Error('Checkout hold should be the temporary 30 minutes');

const method = await db.query(
  "SELECT count(*)::int AS count FROM shipping_methods WHERE code = 'uk-tracked' AND is_active",
);
if (method.rows[0].count !== 1) throw new Error('UK tracked delivery method was not seeded');

const perms = await db.query('SELECT count(*)::int AS count FROM permissions');
if (perms.rows[0].count !== 28) throw new Error(`Expected 28 permissions, got ${perms.rows[0].count}`);

const user = await db.query(
  `INSERT INTO auth.users (id, email, raw_user_meta_data)
   VALUES (gen_random_uuid(), 'reseller@example.com', '{"full_name":"Ada Reseller","business_name":"Ada Goods"}'::jsonb)
   RETURNING id`,
);
const profile = await db.query('SELECT status FROM reseller_profiles WHERE profile_id = $1', [
  user.rows[0].id,
]);
if (profile.rows[0]?.status !== 'pending') throw new Error('Signup did not create a pending reseller');

console.log('schema verification passed');
await db.close();
