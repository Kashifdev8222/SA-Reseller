import type { ApiEnv } from './env.js';
import { getServiceClient } from './supabase.js';

/** Releases reserved units whose 72 hours have ended. Checkout quantity is left alone. */
export async function releaseExpiredReservations(env: ApiEnv) {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return;
  const supabase = getServiceClient(env);
  const { error } = await supabase.rpc('release_expired_reservations');
  if (error) console.error('Reservation release failed', error.message);
}
