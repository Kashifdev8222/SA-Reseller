import { Link } from 'react-router-dom';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`flex items-center gap-2.5 ${light ? 'text-white' : 'text-ink'}`}>
      <img src="/logo.svg" alt="" width={40} height={40} />
      <span className="text-lg font-extrabold tracking-tight">Reseller</span>
    </Link>
  );
}
