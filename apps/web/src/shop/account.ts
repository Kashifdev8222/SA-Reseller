import { fetchMe as loadMe } from '../lib/api';
import { useAccount as useMe } from '../lib/account';
import { useSession } from '../lib/session';

type Account = Awaited<ReturnType<typeof loadMe>>['data'];

export async function fetchMe() {
  const body = await loadMe();
  return body.data;
}

export function homeFor(account: { permissions: string[]; reseller: unknown }) {
  if (account.permissions.includes('admin.access')) return '/admin';
  if (account.reseller) return '/reseller';
  if (account.permissions.includes('warehouse.access')) return '/warehouse';
  return '/reseller';
}

export function allowsPortal(role: 'reseller' | 'admin' | 'warehouse', account: Account) {
  if (role === 'admin') return account.permissions.includes('admin.access');
  if (role === 'warehouse') {
    return account.permissions.includes('warehouse.access') || account.permissions.includes('admin.access');
  }
  return Boolean(account.reseller);
}

export function useAccount() {
  const { ready, session } = useSession();
  const query = useMe();
  const settled = !session || query.isSuccess || query.isError;
  return { ready: ready && settled, account: query.data?.data ?? null };
}
