import type { ApiEnv } from './env.js';
import { getServiceClient } from './supabase.js';

/** Releases reserved units whose 72 hours have ended. Checkout quantity is left alone. */
export async function releaseExpiredReservations(env: ApiEnv) {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return;
  const supabase = getServiceClient(env);
  const { error } = await supabase.rpc('release_expired_reservations');
  if (error) console.error('Reservation release failed', error.message);
}

/** Returns stock from checkout holds that have passed their 30 minutes. */
export async function releaseExpiredPaymentHolds(env: ApiEnv) {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return;
  const supabase = getServiceClient(env);
  const { error } = await supabase.rpc('release_expired_payment_holds');
  if (error) console.error('Checkout hold release failed', error.message);
}
