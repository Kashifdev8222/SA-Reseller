-- Enable RLS and remove client grants. service_role is granted only when that role exists (Supabase).
-- No anon or authenticated policies are created.

CREATE OR REPLACE FUNCTION public.lock_down_business_tables()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  table_name text;
  has_anon boolean;
  has_authenticated boolean;
  has_service boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') INTO has_anon;
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') INTO has_authenticated;
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') INTO has_service;

  FOR table_name IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    IF has_anon THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', table_name);
    END IF;
    IF has_authenticated THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', table_name);
    END IF;
    IF has_service THEN
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', table_name);
    END IF;
  END LOOP;

  IF has_service THEN
    GRANT USAGE ON SCHEMA public TO service_role;
    GRANT EXECUTE ON FUNCTION public.apply_inventory_movement(
      uuid, uuid, text, integer, integer, integer, integer, text, uuid, text, uuid
    ) TO service_role;
  END IF;
END;
$$;

SELECT public.lock_down_business_tables();

REVOKE ALL ON FUNCTION public.apply_inventory_movement(
  uuid, uuid, text, integer, integer, integer, integer, text, uuid, text, uuid
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.lock_down_business_tables() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
