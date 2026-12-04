import { Link } from 'react-router-dom';

function Mark({ light }: { light: boolean }) {
  const bg = light ? '#ffffff' : '#111111';
  const fg = light ? '#111111' : '#ffffff';
  return (
    <svg width="44" height="44" viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill={bg} />
      <path fill={fg} d="M20 8.2 32 15l-12 6.8L8 15 20 8.2Z" />
      <path fill={fg} opacity="0.88" d="M9 16.8 18.6 22.3v11.2L9 27.9V16.8Z" />
      <path fill={fg} opacity="0.62" d="M21.4 22.3 31 16.8v11.1L21.4 33.5V22.3Z" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`flex shrink-0 items-center gap-3 whitespace-nowrap ${light ? 'text-white' : 'text-ink'}`}>
      <Mark light={light} />
      <span className="leading-none">
        <span className="block text-lg font-extrabold tracking-tight">SA</span>
        <span className={`mt-0.5 block text-[11px] font-semibold tracking-[0.2em] uppercase ${light ? 'text-white/65' : 'text-ink/45'}`}>
          Reseller
        </span>
      </span>
    </Link>
  );
}
