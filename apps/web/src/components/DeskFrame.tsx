import type { ReactNode } from 'react';

export function DeskFrame({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  links?: { to: string; label: string; end?: boolean }[];
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold tracking-[0.16em] text-ink/40 uppercase">{kicker}</p>
      <h1 className="mt-1 text-3xl tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="rounded-xl border border-line bg-white px-5 py-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
      <p className="text-xs font-semibold tracking-[0.08em] text-ink/45 uppercase">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-sm leading-5 text-ink/55">{hint}</p>
    </article>
  );
}
