import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envText = await readFile(path.join(root, 'apps', 'api', '.env'), 'utf8');
const databaseUrl = envText.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim();
if (!databaseUrl) throw new Error('DATABASE_URL is empty in apps/api/.env');

const sessionPooler = databaseUrl.includes('@db.efazqyaecrqmxqqjofru.supabase.co:5432')
  ? databaseUrl
      .replace('postgresql://postgres:', 'postgresql://postgres.efazqyaecrqmxqqjofru:')
      .replace(
        '@db.efazqyaecrqmxqqjofru.supabase.co:5432',
        '@aws-1-ap-southeast-1.pooler.supabase.com:5432',
      )
  : null;

const urls = [databaseUrl, sessionPooler].filter(Boolean);
let client;
let connected = false;
let lastError;

for (const url of urls) {
  const attempt = new pg.Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });
  try {
    await attempt.connect();
    client = attempt;
    connected = true;
    console.log(url === databaseUrl ? 'connected with the direct database host' : 'connected with the session pooler');
    break;
  } catch (error) {
    lastError = error;
    await attempt.end().catch(() => {});
  }
}

if (!connected || !client) {
  throw lastError ?? new Error('Could not connect to the database');
}

const migrationsDir = path.join(root, 'supabase', 'migrations');
const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();

try {
  await client.query('BEGIN');
  for (const file of files) {
    const sql = await readFile(path.join(migrationsDir, file), 'utf8');
    await client.query(sql);
    console.log(`applied ${file}`);
  }
  await client.query("NOTIFY pgrst, 'reload schema'");
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
}

const check = await client.query(
  'SELECT country_code, currency_code, vat_registered, price_entry_mode FROM public.tax_settings',
);
console.log(`tax settings: ${JSON.stringify(check.rows[0])}`);
await client.end();
