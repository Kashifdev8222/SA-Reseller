export function poundsToPence(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

export function signedPoundsToPence(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const negative = trimmed.startsWith('-');
  const amount = Math.round(Number(trimmed.slice(negative ? 1 : 0)) * 100);
  if (!Number.isFinite(amount)) return null;
  return negative ? -amount : amount;
}
