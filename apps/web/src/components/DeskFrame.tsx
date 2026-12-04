import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

export function DeskFrame({
  kicker,
  title,
  links,
  children,
}: {
  kicker: string;
  title: string;
  links: { to: string; label: string; end?: boolean }[];
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="rounded-3xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)] lg:sticky lg:top-24 lg:self-start">
        <p className="px-2 text-xs font-semibold tracking-[0.16em] text-ink/45 uppercase">{kicker}</p>
        <nav className="mt-3 grid gap-1">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                isActive
                  ? 'rounded-xl bg-ink px-3 py-2.5 text-sm font-semibold text-white'
                  : 'rounded-xl px-3 py-2.5 text-sm font-medium text-ink/75 hover:bg-mist'
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <h1 className="text-4xl text-pine-deep">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="rounded-2xl border border-line bg-white p-5">
      <p className="text-sm text-ink/55">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
      <p className="mt-2 text-sm leading-5 text-ink/60">{hint}</p>
    </article>
  );
}
