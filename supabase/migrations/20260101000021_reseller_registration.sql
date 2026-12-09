ALTER TABLE public.reseller_profiles
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS company_number text;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  account_type text;
  reseller_role uuid;
  reseller_id uuid;
  address_line text;
  address_city text;
  address_postcode text;
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '')
  );

  account_type := COALESCE(NEW.raw_user_meta_data->>'account_type', 'reseller');

  IF account_type = 'reseller' THEN
    SELECT id INTO reseller_role FROM public.roles WHERE code = 'reseller';
    INSERT INTO public.user_roles (profile_id, role_id) VALUES (NEW.id, reseller_role);
    INSERT INTO public.reseller_profiles (
      profile_id, business_name, contact_name, phone, website, company_number, status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'business_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
      NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'website', '')), ''),
      NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'company_number', '')), ''),
      'pending'
    )
    RETURNING id INTO reseller_id;

    address_line := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'address_line1', '')), '');
    address_city := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'city', '')), '');
    address_postcode := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'postal_code', '')), '');
    IF address_line IS NOT NULL AND address_city IS NOT NULL AND address_postcode IS NOT NULL THEN
      INSERT INTO public.reseller_addresses (
        reseller_profile_id, label, recipient_name, phone, line1, city, postal_code, country_code, is_default
      )
      VALUES (
        reseller_id,
        'Business',
        COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''), 'Business'),
        NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'phone', '')), ''),
        address_line,
        address_city,
        address_postcode,
        'GB',
        true
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
