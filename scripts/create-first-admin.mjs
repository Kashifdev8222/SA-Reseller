import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const envText = await readFile(new URL('../apps/api/.env', import.meta.url), 'utf8');
function readEnv(name) {
  return envText.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim() ?? '';
}

const email = process.env.ADMIN_EMAIL?.trim();
const password = process.env.ADMIN_PASSWORD ?? '';
const fullName = process.env.ADMIN_NAME?.trim() || 'SA Reseller';
if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');

const supabase = createClient(readEnv('SUPABASE_URL'), readEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: listed, error: listError } = await supabase.auth.admin.listUsers({ perPage: 200 });
if (listError) throw listError;
let user = listed.users.find((entry) => entry.email?.toLowerCase() === email.toLowerCase());

if (!user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { account_type: 'staff', full_name: fullName },
  });
  if (error || !data.user) throw error ?? new Error('The admin user was not created');
  user = data.user;
  console.log('created auth user');
} else {
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
    user_metadata: { ...(user.user_metadata ?? {}), account_type: 'staff', full_name: fullName },
  });
  if (error) throw error;
  console.log('updated existing auth user');
}

const { data: profile } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
if (!profile) {
  const { error } = await supabase.from('profiles').insert({
    id: user.id,
    email,
    full_name: fullName,
    status: 'active',
  });
  if (error) throw error;
} else {
  await supabase.from('profiles').update({ email, full_name: fullName, status: 'active' }).eq('id', user.id);
}

const { data: resellerProfile } = await supabase
  .from('reseller_profiles')
  .select('id')
  .eq('profile_id', user.id)
  .maybeSingle();
if (resellerProfile) {
  const { error } = await supabase.from('reseller_profiles').delete().eq('id', resellerProfile.id);
  if (error) throw error;
}

const { data: role, error: roleError } = await supabase
  .from('roles')
  .select('id')
  .eq('code', 'super_admin')
  .single();
if (roleError || !role) throw roleError ?? new Error('super_admin role is missing');

const { error: deleteRolesError } = await supabase.from('user_roles').delete().eq('profile_id', user.id);
if (deleteRolesError) throw deleteRolesError;
const { error: insertRoleError } = await supabase
  .from('user_roles')
  .insert({ profile_id: user.id, role_id: role.id });
if (insertRoleError) throw insertRoleError;

console.log(`super admin ready: ${email}`);
