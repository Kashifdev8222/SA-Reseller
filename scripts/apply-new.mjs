import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const fileName = process.argv[2];
if (!fileName) throw new Error('Pass the migration file name');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envText = await readFile(path.join(root, 'apps', 'api', '.env'), 'utf8');
const databaseUrl = envText.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim();
if (!databaseUrl) throw new Error('DATABASE_URL is empty in apps/api/.env');

const sessionPooler = databaseUrl.includes('@db.efazqyaecrqmxqqjofru.supabase.co:5432')
  ? databaseUrl
      .replace('postgresql://postgres:', 'postgresql://postgres.efazqyaecrqmxqqjofru:')
      .replace('@db.efazqyaecrqmxqqjofru.supabase.co:5432', '@aws-1-ap-southeast-1.pooler.supabase.com:5432')
  : null;

const urls = [databaseUrl, sessionPooler].filter(Boolean);
let client;
let lastError;
for (const url of urls) {
  const attempt = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  try {
    await attempt.connect();
    client = attempt;
    console.log(url === databaseUrl ? 'connected with the direct database host' : 'connected with the session pooler');
    break;
  } catch (error) {
    lastError = error;
    await attempt.end().catch(() => {});
  }
}
if (!client) throw lastError ?? new Error('Could not connect to the database');

const sql = await readFile(path.join(root, 'supabase', 'migrations', fileName), 'utf8');
try {
  await client.query('BEGIN');
  await client.query(sql);
  await client.query("NOTIFY pgrst, 'reload schema'");
  await client.query('COMMIT');
  const count = await client.query('SELECT count(*)::int AS products FROM public.products');
  console.log(`applied ${fileName}; products ${count.rows[0].products}`);
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
