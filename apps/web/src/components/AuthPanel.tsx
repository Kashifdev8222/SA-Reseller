import type { ReactNode } from 'react';
import { Logo } from './Logo';

export function AuthPanel({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto grid max-w-5xl items-stretch gap-6 px-4 py-12 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="hidden flex-col justify-between rounded-3xl bg-ink p-10 text-white lg:flex">
        <Logo light />
        <div>
          <h1 className="text-4xl">{title}</h1>
          <p className="mt-4 leading-relaxed text-white/70">{lede}</p>
        </div>
        <p className="text-sm text-white/45">United Kingdom · Prices in pounds</p>
      </div>
      <div className="rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-8">
        <h1 className="text-4xl lg:hidden">{title}</h1>
        <p className="mt-3 leading-relaxed text-ink/70 lg:hidden">{lede}</p>
        <div className="mt-6 lg:mt-0">{children}</div>
      </div>
    </section>
  );
}
