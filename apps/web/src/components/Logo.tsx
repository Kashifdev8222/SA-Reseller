import { Link } from 'react-router-dom';

function Mark({ light }: { light: boolean }) {
  const tile = light ? '#ffffff' : '#111111';
  const side = light ? '#111111' : '#ffffff';
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" fill={tile} />
      <path fill="#1d4ed8" d="M24 10.5 37.5 18.2 24 25.9 10.5 18.2 24 10.5Z" />
      <path fill={side} d="M11.6 20.2 22.4 26.4v12.4L11.6 32.6V20.2Z" />
      <path fill={side} opacity={light ? 0.72 : 0.78} d="M25.6 26.4 36.4 20.2v12.4L25.6 38.8V26.4Z" />
    </svg>
  );
}

export function Logo({ light = false, to = '/' }: { light?: boolean; to?: string }) {
  return (
    <Link to={to} className={`flex shrink-0 items-center gap-3 whitespace-nowrap ${light ? 'text-white' : 'text-ink'}`}>
      <Mark light={light} />
      <span className="leading-none">
        <span className="block text-[1.15rem] font-extrabold tracking-[-0.04em]">RA</span>
        <span className={`mt-1 block text-[10px] font-semibold tracking-[0.22em] uppercase ${light ? 'text-white/70' : 'text-ink/50'}`}>
          Reseller
        </span>
      </span>
    </Link>
  );
}
