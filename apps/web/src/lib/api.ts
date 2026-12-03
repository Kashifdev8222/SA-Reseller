import { errorBodySchema, healthResponseSchema, meResponseSchema, type MeResponse } from '@sa/contracts';
import { getBrowserSupabase } from './supabase';

const configuredBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');
const apiBase = configuredBase || (import.meta.env.DEV ? 'http://localhost:4000' : '');

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = getBrowserSupabase();
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  if (session?.access_token) headers.set('authorization', `Bearer ${session.access_token}`);

  const response = await fetch(`${apiBase}/api/v1${path}`, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorBodySchema.safeParse(payload);
    if (parsed.success) {
      throw new ApiError(response.status, parsed.data.error.code, parsed.data.error.message);
    }
    throw new ApiError(response.status, 'INTERNAL', 'The request failed');
  }
  return payload as T;
}

export async function fetchHealth() {
  const response = await fetch(`${apiBase}/api/v1/health`);
  if (!response.ok) throw new Error(`Health check failed (${response.status})`);
  return healthResponseSchema.parse(await response.json());
}

export async function fetchMe(): Promise<MeResponse> {
  return meResponseSchema.parse(await apiFetch('/me'));
}
