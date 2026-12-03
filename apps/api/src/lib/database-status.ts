import type { ApiEnv } from './env.js';
import { getServiceClient } from './supabase.js';

export type DatabaseStatus = 'not_configured' | 'connected' | 'schema_missing' | 'unreachable';

export async function checkDatabase(env: ApiEnv): Promise<DatabaseStatus> {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return 'not_configured';

  try {
    const client = getServiceClient(env);
    const { error } = await client.from('tax_settings').select('country_code').limit(1);
    if (!error) return 'connected';

    const message = `${error.code ?? ''} ${error.message}`.toLowerCase();
    if (
      error.code === 'PGRST205' ||
      error.code === '42P01' ||
      message.includes('schema cache') ||
      message.includes('does not exist') ||
      message.includes('could not find')
    ) {
      return 'schema_missing';
    }
    return 'unreachable';
  } catch {
    return 'unreachable';
  }
}
