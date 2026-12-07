import type { MouseEventHandler, ReactNode } from 'react';
import { Link as RouterLink, useNavigate as useRouterNavigate } from 'react-router-dom';

type LinkProps = {
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string | number | boolean | undefined>;
  className?: string;
  onClick?: MouseEventHandler;
  children?: ReactNode;
};

function hrefOf(to: string, params?: Record<string, string>, search?: LinkProps['search']) {
  let href = to;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      href = href.replace(`$${key}`, encodeURIComponent(value));
    }
  }
  if (search) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(search)) {
      if (value !== undefined && value !== false) query.set(key, String(value));
    }
    const text = query.toString();
    if (text) href += `?${text}`;
  }
  return href;
}

export function Link({ to, params, search, className, onClick, children }: LinkProps) {
  return (
    <RouterLink to={hrefOf(to, params, search)} className={className} onClick={onClick}>
      {children}
    </RouterLink>
  );
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  return ({ to }: { to: string }) => {
    navigate(to);
  };
}
