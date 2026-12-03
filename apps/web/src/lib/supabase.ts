import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const projectUrl = 'https://efazqyaecrqmxqqjofru.supabase.co';
const projectAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmYXpxeWFlY3JxbXhxcWpvZnJ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyODYyNTUsImV4cCI6MjExMTg2MjI1NX0.jMWd0Xck1BHZikDrsQ0CsnZx0qZTdQPhcbOzlnNkpx4';

function configuredAnonKey() {
  const raw = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^(?:VITE_SUPABASE_ANON_KEY|KEY)=/i, '')
    .trim();
  const payload = raw.split('.')[1];
  if (!payload) return projectAnonKey;
  try {
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: string;
      ref?: string;
    };
    if (decoded.role === 'anon' && decoded.ref === 'efazqyaecrqmxqqjofru') return raw;
  } catch {
    return projectAnonKey;
  }
  return projectAnonKey;
}

let client: SupabaseClient | null = null;

/** Browser client. Uses the anon key only. Business data goes through the API. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (!client) {
    const configuredUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
    client = createClient(configuredUrl || projectUrl, configuredAnonKey(), {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}
