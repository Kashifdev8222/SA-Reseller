import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ApiEnv } from './env.js';

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client. The service-role key is read from the API
 * environment and is never exposed to the browser.
 */
export function getServiceClient(env: ApiEnv): SupabaseClient {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error('Supabase is not configured');
  }
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
