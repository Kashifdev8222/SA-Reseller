import type { ReactNode } from 'react';

export function deskGreeting() {
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const date = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return `${hello} · ${date}`;
}

export function DeskWelcome({
  greeting,
  title,
  detail,
  action,
}: {
  greeting: string;
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
      <div className="min-w-0">
        <p className="text-sm text-ink/55">{greeting}</p>
        <h1 className="mt-0.5 text-[1.65rem]">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/60">{detail}</p>
      </div>
      {action}
    </div>
  );
}

export function DeskFrame({
  kicker,
  title,
  plain,
  children,
}: {
  kicker?: string;
  title?: string;
  links?: { to: string; label: string; end?: boolean }[];
  plain?: boolean;
  children: ReactNode;
}) {
  if (plain) return <div className="min-w-0">{children}</div>;
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold tracking-[0.16em] text-ink/40 uppercase">{kicker}</p>
      <h1 className="mt-1 text-3xl tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

export function StatCard({ label, value, hint, icon }: { label: string; value: string; hint: string; icon?: ReactNode }) {
  return (
    <article className="rounded-xl border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-ink/45 uppercase">{label}</p>
        {icon ? <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e8f0fe] text-pine">{icon}</span> : null}
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-xs leading-5 text-ink/50">{hint}</p>
    </article>
  );
}
