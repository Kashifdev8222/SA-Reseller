import {
  addressSchema,
  adminResellerSchema,
  pageQuerySchema,
  patchMeSchema,
  resellerProfileSchema,
  rolePatchSchema,
  staffInviteSchema,
  staffPasswordSchema,
  statusPatchSchema,
} from '@sa/contracts';
import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { getServiceClient } from '../../lib/supabase.js';
import {
  asyncRoute,
  requireAuth,
  requirePermission,
  requireRole,
  serializeActor,
  type Actor,
  type AuthResolver,
} from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

function actorOf(res: { locals: { actor?: Actor } }) {
  const actor = res.locals.actor;
  if (!actor) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in is required');
  return actor;
}

function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function identityRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/me',
    auth,
    asyncRoute(async (_req, res) => {
      res.json({ data: serializeActor(actorOf(res)) });
    }),
  );

  router.patch(
    '/me',
    auth,
    asyncRoute(async (req, res) => {
      const actor = actorOf(res);
      const body = patchMeSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const update: { full_name?: string; phone?: string | null } = {};
      if (body.fullName !== undefined) update.full_name = body.fullName;
      if (body.phone !== undefined) update.phone = emptyToNull(body.phone);
      const { error } = await supabase.from('profiles').update(update).eq('id', actor.profileId);
      if (error) throw new AppError(409, 'CONFLICT', 'The profile could not be saved');
      res.json({
        data: serializeActor({
          ...actor,
          fullName: update.full_name ?? actor.fullName,
          phone: body.phone !== undefined ? update.phone ?? null : actor.phone,
        }),
      });
    }),
  );

  router.put(
    '/me/reseller-profile',
    auth,
    requireRole('reseller'),
    asyncRoute(async (req, res) => {
      const actor = actorOf(res);
      const body = resellerProfileSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const row = {
        business_name: body.businessName,
        contact_name: body.contactName,
        phone: emptyToNull(body.phone),
        brand_name: emptyToNull(body.brandName),
        branding_details: emptyToNull(body.brandingDetails),
      };
      if (actor.reseller) {
        const { error } = await supabase.from('reseller_profiles').update(row).eq('id', actor.reseller.id);
        if (error) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be saved');
        res.json({
          data: {
            ...actor.reseller,
            businessName: row.business_name,
            contactName: row.contact_name,
            phone: row.phone,
            brandName: row.brand_name,
            brandingDetails: row.branding_details,
          },
        });
        return;
      }
      const { data, error } = await supabase
        .from('reseller_profiles')
        .insert({ profile_id: actor.profileId, status: 'pending', ...row })
        .select('id, status')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be saved');
      res.status(201).json({
        data: {
          id: data.id,
          status: data.status,
          businessName: row.business_name,
          contactName: row.contact_name,
          phone: row.phone,
          brandName: row.brand_name,
          brandingDetails: row.branding_details,
        },
      });
    }),
  );

  router.get(
    '/me/addresses',
    auth,
    asyncRoute(async (_req, res) => {
      const actor = activeReseller(res);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('reseller_addresses')
        .select('id, label, recipient_name, phone, line1, line2, city, region, postal_code, country_code, is_default')
        .eq('reseller_profile_id', actor.reseller.id)
        .order('created_at');
      if (error) throw new AppError(409, 'CONFLICT', 'Addresses could not be loaded');
      res.json({ data: (data ?? []).map(serializeAddress) });
    }),
  );

  router.post(
    '/me/addresses',
    auth,
    asyncRoute(async (req, res) => {
      const actor = activeReseller(res);
      const body = addressSchema.parse(req.body);
      const supabase = getServiceClient(env);
      if (body.isDefault) await clearDefaultAddress(env, actor.reseller.id);
      const { data, error } = await supabase
        .from('reseller_addresses')
        .insert({
          reseller_profile_id: actor.reseller.id,
          label: body.label,
          recipient_name: body.recipientName,
          phone: emptyToNull(body.phone),
          line1: body.line1,
          line2: emptyToNull(body.line2),
          city: body.city,
          region: emptyToNull(body.region),
          postal_code: body.postalCode,
          country_code: body.countryCode.toUpperCase(),
          is_default: body.isDefault,
        })
        .select('id, label, recipient_name, phone, line1, line2, city, region, postal_code, country_code, is_default')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The address could not be saved');
      res.status(201).json({ data: serializeAddress(data) });
    }),
  );

  router.patch(
    '/me/addresses/:id',
    auth,
    asyncRoute(async (req, res) => {
      const actor = activeReseller(res);
      const body = addressSchema.parse(req.body);
      const supabase = getServiceClient(env);
      if (body.isDefault) await clearDefaultAddress(env, actor.reseller.id);
      const { data, error } = await supabase
        .from('reseller_addresses')
        .update({
          label: body.label,
          recipient_name: body.recipientName,
          phone: emptyToNull(body.phone),
          line1: body.line1,
          line2: emptyToNull(body.line2),
          city: body.city,
          region: emptyToNull(body.region),
          postal_code: body.postalCode,
          country_code: body.countryCode.toUpperCase(),
          is_default: body.isDefault,
        })
        .eq('id', req.params.id)
        .eq('reseller_profile_id', actor.reseller.id)
        .select('id, label, recipient_name, phone, line1, line2, city, region, postal_code, country_code, is_default')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The address could not be saved');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Address not found');
      res.json({ data: serializeAddress(data) });
    }),
  );

  router.delete(
    '/me/addresses/:id',
    auth,
    asyncRoute(async (req, res) => {
      const actor = activeReseller(res);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('reseller_addresses')
        .delete()
        .eq('id', req.params.id)
        .eq('reseller_profile_id', actor.reseller.id)
        .select('id')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The address could not be removed');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Address not found');
      res.status(204).send();
    }),
  );

  router.post(
    '/admin/staff',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (req, res) => {
      const body = staffInviteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const created = await supabase.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: { account_type: 'staff', full_name: body.fullName },
      });
      let userId = created.data.user?.id ?? null;
      let updatedExisting = false;
      if (created.error || !userId) {
        const duplicate = /already|registered|exists/i.test(created.error?.message ?? '');
        if (!duplicate) {
          throw new AppError(409, 'CONFLICT', created.error?.message ?? 'The account could not be created');
        }
        userId = await passwordForExistingStaff(env, body.email, body.password, body.fullName);
        updatedExisting = true;
      }
      await ensureProfile(env, userId, body.email, body.fullName);
      await replaceRoles(env, userId, [body.role]);
      res.status(201).json({ data: { id: userId, email: body.email, role: body.role, updatedExisting } });
    }),
  );

  router.patch(
    '/admin/staff/:id/password',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (req, res) => {
      const body = staffPasswordSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { error } = await supabase.auth.admin.updateUserById(req.params.id, {
        password: body.password,
        email_confirm: true,
      });
      if (error) throw new AppError(409, 'CONFLICT', 'The password could not be saved');
      res.json({ data: { id: req.params.id } });
    }),
  );

  router.get(
    '/admin/staff',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const roles = await supabase.from('roles').select('id, code').in('code', ['super_admin', 'warehouse_staff']);
      if (roles.error || !roles.data) throw new AppError(409, 'CONFLICT', 'Staff could not be loaded');
      const roleIds = roles.data.map((role) => role.id);
      const links = await supabase.from('user_roles').select('profile_id, role_id').in('role_id', roleIds);
      if (links.error) throw new AppError(409, 'CONFLICT', 'Staff could not be loaded');
      const profileIds = [...new Set((links.data ?? []).map((row) => row.profile_id as string))];
      if (profileIds.length === 0) {
        res.json({ data: [] });
        return;
      }
      const [profiles, assignments] = await Promise.all([
        supabase.from('profiles').select('id, email, full_name, status').in('id', profileIds),
        supabase.from('warehouse_assignments').select('profile_id, warehouse_id, warehouses(name)').in('profile_id', profileIds),
      ]);
      if (profiles.error || assignments.error) throw new AppError(409, 'CONFLICT', 'Staff could not be loaded');
      const roleById = new Map(roles.data.map((role) => [role.id, role.code]));
      res.json({
        data: (profiles.data ?? []).map((profile) => ({
          id: profile.id,
          email: profile.email,
          fullName: profile.full_name,
          status: profile.status,
          roles: (links.data ?? [])
            .filter((link) => link.profile_id === profile.id)
            .map((link) => roleById.get(link.role_id as string))
            .filter((code): code is string => Boolean(code)),
          warehouses: (assignments.data ?? [])
            .filter((row) => row.profile_id === profile.id)
            .map((row) => {
              const warehouse = Array.isArray(row.warehouses) ? row.warehouses[0] : row.warehouses;
              return { id: row.warehouse_id as string, name: (warehouse as { name?: string } | null)?.name ?? '' };
            }),
        })),
      });
    }),
  );

  router.post(
    '/admin/staff/:id/warehouses',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (req, res) => {
      const warehouseId = z.string().uuid().parse((req.body as { warehouseId?: string }).warehouseId);
      const supabase = getServiceClient(env);
      const { error } = await supabase.from('warehouse_assignments').upsert(
        { profile_id: req.params.id, warehouse_id: warehouseId },
        { onConflict: 'profile_id,warehouse_id' },
      );
      if (error) throw new AppError(409, 'CONFLICT', 'The warehouse could not be assigned');
      res.status(201).json({ data: { profileId: req.params.id, warehouseId } });
    }),
  );

  router.patch(
    '/admin/users/:id/roles',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (req, res) => {
      const body = rolePatchSchema.parse(req.body);
      await replaceRoles(env, req.params.id, body.roles);
      res.json({ data: { id: req.params.id, roles: body.roles } });
    }),
  );

  router.patch(
    '/admin/users/:id/status',
    auth,
    requirePermission('identity.staff.manage'),
    asyncRoute(async (req, res) => {
      const body = statusPatchSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('profiles')
        .update({ status: body.status })
        .eq('id', req.params.id)
        .select('id')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The account status could not be saved');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Account not found');
      res.json({ data: { id: data.id, status: body.status } });
    }),
  );

  router.get(
    '/admin/resellers',
    auth,
    requirePermission('identity.reseller.review'),
    asyncRoute(async (req, res) => {
      const query = pageQuerySchema.parse(req.query);
      const supabase = getServiceClient(env);
      const from = (query.page - 1) * query.limit;
      const { data, error, count } = await supabase
        .from('reseller_profiles')
        .select(
          'id, status, business_name, contact_name, phone, website, company_number, brand_name, branding_details, created_at, profiles!reseller_profiles_profile_id_fkey(email, full_name), reseller_addresses(line1, city, postal_code, is_default)',
          { count: 'exact' },
        )
        .order('created_at', { ascending: false })
        .range(from, from + query.limit - 1);
      if (error) throw new AppError(409, 'CONFLICT', 'Resellers could not be loaded');
      res.json({
        data: (data ?? []).map((row) => {
          const profile = asOne(row.profiles as { email: string; full_name: string } | { email: string; full_name: string }[] | null);
          const address = businessAddress(
            row.reseller_addresses as
              | { line1: string; city: string; postal_code: string; is_default: boolean }
              | { line1: string; city: string; postal_code: string; is_default: boolean }[]
              | null,
          );
          return {
            id: row.id,
            status: row.status,
            businessName: row.business_name,
            contactName: row.contact_name,
            phone: row.phone,
            website: row.website,
            companyNumber: row.company_number,
            addressLine1: address?.line1 ?? '',
            city: address?.city ?? '',
            postalCode: address?.postal_code ?? '',
            brandName: row.brand_name,
            brandingDetails: row.branding_details,
            email: profile?.email ?? '',
            fullName: profile?.full_name ?? '',
            createdAt: row.created_at,
          };
        }),
        page: query.page,
        limit: query.limit,
        total: count ?? 0,
      });
    }),
  );

  router.post(
    '/admin/resellers',
    auth,
    requirePermission('identity.reseller.review'),
    asyncRoute(async (req, res) => {
      const body = adminResellerSchema.parse(req.body);
      const actor = actorOf(res);
      const supabase = getServiceClient(env);
      const approval = body.approve
        ? { status: 'active' as const, approved_at: new Date().toISOString(), approved_by: actor.profileId }
        : { status: 'pending' as const };
      const created = await supabase.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: {
          account_type: 'reseller',
          full_name: body.fullName,
          business_name: body.businessName,
          phone: body.phone,
          website: body.website ?? '',
          company_number: body.companyNumber ?? '',
          address_line1: body.addressLine1,
          city: body.city,
          postal_code: body.postalCode,
        },
      });
      if (created.error || !created.data.user) {
        const duplicate = /already|registered|exists/i.test(created.error?.message ?? '');
        throw new AppError(
          409,
          'CONFLICT',
          duplicate ? 'That email already has an account' : (created.error?.message ?? 'The reseller could not be created'),
        );
      }
      const userId = created.data.user.id;
      const existing = await supabase.from('reseller_profiles').select('id').eq('profile_id', userId).maybeSingle();
      let resellerId = existing.data?.id as string | undefined;
      if (!resellerId) {
        const inserted = await supabase
          .from('reseller_profiles')
          .insert({
            profile_id: userId,
            business_name: body.businessName,
            contact_name: body.fullName,
            phone: body.phone,
            website: emptyToNull(body.website),
            company_number: emptyToNull(body.companyNumber),
            ...approval,
          })
          .select('id')
          .single();
        if (inserted.error || !inserted.data) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be created');
        resellerId = inserted.data.id;
      } else {
        const updated = await supabase
          .from('reseller_profiles')
          .update({
            business_name: body.businessName,
            contact_name: body.fullName,
            phone: body.phone,
            website: emptyToNull(body.website),
            company_number: emptyToNull(body.companyNumber),
            ...approval,
          })
          .eq('id', resellerId);
        if (updated.error) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be saved');
      }
      const profileUpdate = await supabase.from('profiles').update({ full_name: body.fullName, phone: body.phone }).eq('id', userId);
      if (profileUpdate.error) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be saved');
      if (!resellerId) throw new AppError(409, 'CONFLICT', 'The reseller profile could not be created');
      await saveBusinessAddress(env, resellerId, body);
      res.status(201).json({ data: { id: resellerId, email: body.email, status: body.approve ? 'active' : 'pending' } });
    }),
  );

  router.post('/admin/resellers/:id/approve', auth, requirePermission('identity.reseller.review'), review(env, 'active'));
  router.post('/admin/resellers/:id/reject', auth, requirePermission('identity.reseller.review'), review(env, 'rejected'));
  router.post('/admin/resellers/:id/suspend', auth, requirePermission('identity.reseller.review'), review(env, 'suspended'));

  return router;
}

function review(env: ApiEnv, status: 'active' | 'rejected' | 'suspended') {
  return asyncRoute(async (req, res) => {
    const actor = actorOf(res);
    const supabase = getServiceClient(env);
    const update =
      status === 'active'
        ? { status, approved_at: new Date().toISOString(), approved_by: actor.profileId }
        : { status };
    const { data, error } = await supabase
      .from('reseller_profiles')
      .update(update)
      .eq('id', req.params.id)
      .select('id, status')
      .maybeSingle();
    if (error) throw new AppError(409, 'CONFLICT', 'The reseller status could not be saved');
    if (!data) throw new AppError(404, 'NOT_FOUND', 'Reseller not found');
    res.json({ data: { id: data.id, status: data.status } });
  });
}

function activeReseller(res: { locals: { actor?: Actor } }) {
  const actor = actorOf(res);
  if (!actor.reseller || actor.reseller.status !== 'active') {
    throw new AppError(403, 'FORBIDDEN', 'Only an active reseller can manage delivery addresses');
  }
  return actor as Actor & { reseller: NonNullable<Actor['reseller']> };
}

async function saveBusinessAddress(
  env: ApiEnv,
  resellerProfileId: string,
  body: { fullName: string; phone: string; addressLine1: string; city: string; postalCode: string },
) {
  const supabase = getServiceClient(env);
  const row = {
    label: 'Business',
    recipient_name: body.fullName,
    phone: body.phone,
    line1: body.addressLine1,
    city: body.city,
    postal_code: body.postalCode,
    country_code: 'GB',
    is_default: true,
  };
  const existing = await supabase
    .from('reseller_addresses')
    .select('id')
    .eq('reseller_profile_id', resellerProfileId)
    .eq('is_default', true)
    .maybeSingle();
  if (existing.error) throw new AppError(409, 'CONFLICT', 'The business address could not be saved');
  if (existing.data?.id) {
    const updated = await supabase.from('reseller_addresses').update(row).eq('id', existing.data.id);
    if (updated.error) throw new AppError(409, 'CONFLICT', 'The business address could not be saved');
    return;
  }
  const inserted = await supabase.from('reseller_addresses').insert({ reseller_profile_id: resellerProfileId, ...row });
  if (inserted.error) throw new AppError(409, 'CONFLICT', 'The business address could not be saved');
}

function businessAddress(
  value:
    | { line1: string; city: string; postal_code: string; is_default: boolean }
    | { line1: string; city: string; postal_code: string; is_default: boolean }[]
    | null,
) {
  const rows = !value ? [] : Array.isArray(value) ? value : [value];
  return rows.find((row) => row.is_default) ?? rows[0] ?? null;
}

async function clearDefaultAddress(env: ApiEnv, resellerProfileId: string) {
  const supabase = getServiceClient(env);
  const { error } = await supabase
    .from('reseller_addresses')
    .update({ is_default: false })
    .eq('reseller_profile_id', resellerProfileId)
    .eq('is_default', true);
  if (error) throw new AppError(409, 'CONFLICT', 'The default address could not be changed');
}

async function passwordForExistingStaff(env: ApiEnv, email: string, password: string, fullName: string) {
  const supabase = getServiceClient(env);
  const profile = await supabase.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (profile.error || !profile.data) {
    throw new AppError(409, 'CONFLICT', 'That email already has an account');
  }
  const reseller = await supabase
    .from('reseller_profiles')
    .select('id')
    .eq('profile_id', profile.data.id)
    .maybeSingle();
  if (reseller.data) throw new AppError(409, 'CONFLICT', 'That email already belongs to a reseller');
  const updated = await supabase.auth.admin.updateUserById(profile.data.id, {
    password,
    email_confirm: true,
    user_metadata: { account_type: 'staff', full_name: fullName },
  });
  if (updated.error) throw new AppError(409, 'CONFLICT', 'The password could not be saved');
  return profile.data.id as string;
}

async function ensureProfile(env: ApiEnv, profileId: string, email: string, fullName: string) {
  const supabase = getServiceClient(env);
  const { data } = await supabase.from('profiles').select('id').eq('id', profileId).maybeSingle();
  if (data) return;
  const { error } = await supabase.from('profiles').insert({
    id: profileId,
    email,
    full_name: fullName,
  });
  if (error) throw new AppError(409, 'CONFLICT', 'The staff profile could not be created');
}

async function replaceRoles(env: ApiEnv, profileId: string, roles: string[]) {
  const supabase = getServiceClient(env);
  const { data: roleRows, error: roleError } = await supabase.from('roles').select('id, code').in('code', roles);
  if (roleError || !roleRows || roleRows.length !== roles.length) {
    throw new AppError(400, 'VALIDATION_ERROR', 'One or more roles are unknown');
  }
  const { error: deleteError } = await supabase.from('user_roles').delete().eq('profile_id', profileId);
  if (deleteError) throw new AppError(409, 'CONFLICT', 'The roles could not be saved');
  const { error: insertError } = await supabase.from('user_roles').insert(
    roleRows.map((role) => ({ profile_id: profileId, role_id: role.id })),
  );
  if (insertError) throw new AppError(409, 'CONFLICT', 'The roles could not be saved');
}

function serializeAddress(row: {
  id: string;
  label: string;
  recipient_name: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postal_code: string;
  country_code: string;
  is_default: boolean;
}) {
  return {
    id: row.id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    region: row.region,
    postalCode: row.postal_code,
    countryCode: row.country_code,
    isDefault: row.is_default,
  };
}

function asOne<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
