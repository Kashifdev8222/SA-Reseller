import type { NextFunction, Request, Response } from 'express';
import type { ApiEnv } from '../lib/env.js';
import { getServiceClient } from '../lib/supabase.js';
import { AppError } from './error.js';

export type ResellerState = {
  id: string;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  businessName: string;
  contactName: string;
  phone: string | null;
  brandName: string | null;
  brandingDetails: string | null;
};

export type Actor = {
  profileId: string;
  email: string;
  fullName: string;
  phone: string | null;
  profileStatus: 'active' | 'disabled';
  roles: string[];
  permissions: string[];
  reseller: ResellerState | null;
};

export type AuthResolver = (token: string) => Promise<Actor | null>;

type RolePermissionRow = { permissions: { code: string } | { code: string }[] | null };
type RoleRow = { code: string; role_permissions: RolePermissionRow[] | null };
type UserRoleRow = { roles: RoleRow | RoleRow[] | null };
type ResellerRow = {
  id: string;
  status: ResellerState['status'];
  business_name: string;
  contact_name: string;
  phone: string | null;
  brand_name: string | null;
  branding_details: string | null;
};

function asArray<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function serializeActor(actor: Actor) {
  return {
    id: actor.profileId,
    email: actor.email,
    fullName: actor.fullName,
    phone: actor.phone,
    status: actor.profileStatus,
    roles: actor.roles,
    permissions: actor.permissions,
    reseller: actor.reseller,
  };
}

const actorCache = new Map<string, { actor: Actor; expires: number }>();

export async function resolveActorFromSupabase(env: ApiEnv, token: string): Promise<Actor | null> {
  const cached = actorCache.get(token);
  if (cached && cached.expires > Date.now()) return cached.actor;

  const supabase = getServiceClient(env);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;

  const [profileResult, roleResult, resellerResult] = await Promise.all([
    supabase.from('profiles').select('id, email, full_name, phone, status').eq('id', data.user.id).maybeSingle(),
    supabase
      .from('user_roles')
      .select('roles(code, role_permissions(permissions(code)))')
      .eq('profile_id', data.user.id),
    supabase
      .from('reseller_profiles')
      .select('id, status, business_name, contact_name, phone, brand_name, branding_details')
      .eq('profile_id', data.user.id)
      .maybeSingle(),
  ]);
  const profile = profileResult.data;
  const roleRows = roleResult.data;
  const resellerRow = resellerResult.data;
  if (profileResult.error || !profile || roleResult.error || resellerResult.error) return null;

  const roles = new Set<string>();
  const permissions = new Set<string>();
  for (const entry of asArray(roleRows as UserRoleRow[] | null)) {
    for (const role of asArray(entry.roles)) {
      roles.add(role.code);
      for (const binding of role.role_permissions ?? []) {
        for (const permission of asArray(binding.permissions)) {
          permissions.add(permission.code);
        }
      }
    }
  }

  const actor: Actor = {
    profileId: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    phone: profile.phone,
    profileStatus: profile.status,
    roles: [...roles],
    permissions: [...permissions],
    reseller: resellerRow
      ? {
          id: resellerRow.id,
          status: resellerRow.status,
          businessName: resellerRow.business_name,
          contactName: resellerRow.contact_name,
          phone: resellerRow.phone,
          brandName: resellerRow.brand_name,
          brandingDetails: resellerRow.branding_details,
        }
      : null,
  };
  actorCache.set(token, { actor, expires: Date.now() + 20_000 });
  return actor;
}

export function requireAuth(env: ApiEnv, resolveActor?: AuthResolver) {
  const resolve = resolveActor ?? ((token: string) => resolveActorFromSupabase(env, token));
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const header = req.header('authorization') ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Sign in is required'));
        return;
      }
      const actor = await resolve(token);
      if (!actor) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Sign in is required'));
        return;
      }
      if (actor.profileStatus === 'disabled') {
        next(new AppError(403, 'FORBIDDEN', 'This account is disabled'));
        return;
      }
      res.locals.actor = actor;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requirePermission(code: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const actor = res.locals.actor as Actor | undefined;
    if (!actor) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Sign in is required'));
      return;
    }
    if (!actor.permissions.includes(code)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
      return;
    }
    next();
  };
}

export function requireRole(role: string) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const actor = res.locals.actor as Actor | undefined;
    if (!actor?.roles.includes(role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
      return;
    }
    next();
  };
}

/** Pending, suspended, and rejected resellers can keep a profile and cannot trade. */
export function requireTradingReseller(_req: Request, res: Response, next: NextFunction) {
  const actor = res.locals.actor as Actor | undefined;
  if (!actor?.reseller || actor.reseller.status !== 'active') {
    next(
      new AppError(
        403,
        'FORBIDDEN',
        'Only an active reseller can reserve, purchase, or request fulfillment',
      ),
    );
    return;
  }
  next();
}

export function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
}
