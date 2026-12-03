CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE RESTRICT,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  phone text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code IN ('super_admin', 'reseller', 'warehouse_staff')),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.role_permissions (
  role_id uuid NOT NULL REFERENCES public.roles (id) ON DELETE RESTRICT,
  permission_id uuid NOT NULL REFERENCES public.permissions (id) ON DELETE RESTRICT,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE public.user_roles (
  profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  role_id uuid NOT NULL REFERENCES public.roles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, role_id)
);

CREATE TABLE public.reseller_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE RESTRICT,
  business_name text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  phone text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'rejected')),
  brand_name text,
  branding_details text,
  logo_storage_path text,
  approved_at timestamptz,
  approved_by uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.reseller_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  label text NOT NULL DEFAULT '',
  recipient_name text NOT NULL,
  phone text,
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  region text,
  postal_code text NOT NULL,
  country_code text NOT NULL DEFAULT 'GB',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX reseller_addresses_one_default
  ON public.reseller_addresses (reseller_profile_id)
  WHERE is_default;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER reseller_profiles_set_updated_at
  BEFORE UPDATE ON public.reseller_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER reseller_addresses_set_updated_at
  BEFORE UPDATE ON public.reseller_addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
