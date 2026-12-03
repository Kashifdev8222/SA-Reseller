import { Link } from 'react-router-dom';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-ink">
      <img src="/logo.svg" alt="" width={36} height={36} />
      <span>
        <span className="block text-[15px] leading-none font-semibold tracking-tight">SA Reseller</span>
        <span className="mt-1 block text-[11px] leading-none text-ink/50">UK wholesale</span>
      </span>
    </Link>
  );
}
