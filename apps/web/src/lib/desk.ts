export function homeFor(account: { permissions: string[]; reseller: unknown }): string {
  if (account.permissions.includes('admin.access')) return '/admin';
  if (account.reseller) return '/app';
  if (account.permissions.includes('warehouse.access')) return '/warehouse';
  return '/app';
}
