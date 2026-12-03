import { healthResponseSchema } from '@sa/contracts';

const configuredBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');
const apiBase = configuredBase || (import.meta.env.DEV ? 'http://localhost:4000' : '');

export async function fetchHealth() {
  const response = await fetch(`${apiBase}/api/v1/health`);
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }
  return healthResponseSchema.parse(await response.json());
}
