INSERT INTO public.roles (code, name) VALUES
  ('super_admin', 'Super Admin'),
  ('reseller', 'Reseller'),
  ('warehouse_staff', 'Warehouse staff');

INSERT INTO public.permissions (code, description) VALUES
  ('admin.access', 'Open the admin desk'),
  ('warehouse.access', 'Open the warehouse desk'),
  ('identity.staff.manage', 'Invite and manage staff'),
  ('identity.reseller.review', 'Approve, reject, or suspend resellers'),
  ('catalog.read', 'Read the catalog'),
  ('catalog.write', 'Edit the catalog'),
  ('inventory.read', 'Read warehouse inventory'),
  ('inventory.write', 'Receive and adjust inventory'),
  ('reservation.create', 'Create a reservation'),
  ('reservation.read', 'Read reservations'),
  ('purchase.create', 'Create a purchase'),
  ('purchase.read', 'Read purchases'),
  ('allocation.read', 'Read paid allocations'),
  ('fulfillment.create', 'Create a fulfillment request'),
  ('fulfillment.read', 'Read fulfillment requests'),
  ('fulfillment.transition', 'Move a fulfillment request through the warehouse'),
  ('shipping.manage', 'Manage couriers and shipping methods'),
  ('pricing.manage', 'Manage delivery and failed-delivery rules'),
  ('pricing.quote', 'Request a delivery quote'),
  ('payment.checkout', 'Start an online wholesale checkout'),
  ('payment.read', 'Read payments'),
  ('payment.refund', 'Record an authorized adjustment or refund'),
  ('invoice.read', 'Read invoices'),
  ('returns.manage', 'Record an operational return'),
  ('settings.manage', 'Manage platform settings'),
  ('audit.read', 'Read the activity log'),
  ('report.admin', 'Read admin reports'),
  ('report.warehouse', 'Read warehouse reports');

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  (r.code = 'super_admin' AND p.code IN (
    'admin.access', 'warehouse.access', 'identity.staff.manage', 'identity.reseller.review',
    'catalog.read', 'catalog.write', 'inventory.read', 'inventory.write',
    'reservation.read', 'purchase.read', 'allocation.read',
    'fulfillment.read', 'fulfillment.transition', 'shipping.manage',
    'pricing.manage', 'pricing.quote', 'payment.read', 'payment.refund',
    'invoice.read', 'returns.manage', 'settings.manage', 'audit.read',
    'report.admin', 'report.warehouse'
  ))
  OR (r.code = 'reseller' AND p.code IN (
    'catalog.read', 'reservation.create', 'reservation.read',
    'purchase.create', 'purchase.read', 'allocation.read',
    'fulfillment.create', 'fulfillment.read', 'pricing.quote',
    'payment.checkout', 'payment.read', 'invoice.read'
  ))
  OR (r.code = 'warehouse_staff' AND p.code IN (
    'warehouse.access', 'catalog.read', 'inventory.read', 'inventory.write',
    'allocation.read', 'fulfillment.read', 'fulfillment.transition',
    'returns.manage', 'report.warehouse'
  ))
);

INSERT INTO public.reservation_policies (is_enabled, duration_hours, effective_from)
VALUES (true, 72, now());

INSERT INTO public.tax_settings (
  country_code, currency_code, currency_symbol, locale, vat_registered, vat_number, price_entry_mode
) VALUES (
  'GB', 'GBP', '£', 'en-GB', false, NULL, NULL
);

INSERT INTO public.platform_settings (key, value) VALUES
  ('public_catalog_price_mode', 'null'::jsonb),
  ('reseller_approval_required', 'null'::jsonb),
  ('operating_country', '"GB"'::jsonb),
  ('currency_code', '"GBP"'::jsonb),
  ('currency_symbol', '"£"'::jsonb),
  ('locale', '"en-GB"'::jsonb),
  ('reservation_hours', '72'::jsonb),
  ('checkout_hold_minutes', 'null'::jsonb),
  ('delivery_collection_timing', 'null'::jsonb),
  ('legal_entity', 'null'::jsonb),
  ('cancellation_policy', 'null'::jsonb),
  ('discount_policy', 'null'::jsonb),
  ('notification_channels', 'null'::jsonb),
  ('recipient_retention', 'null'::jsonb);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  account_type text;
  reseller_role uuid;
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );

  account_type := COALESCE(NEW.raw_user_meta_data->>'account_type', 'reseller');

  IF account_type = 'reseller' THEN
    SELECT id INTO reseller_role FROM public.roles WHERE code = 'reseller';
    INSERT INTO public.user_roles (profile_id, role_id) VALUES (NEW.id, reseller_role);
    INSERT INTO public.reseller_profiles (profile_id, business_name, contact_name, status)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'business_name', ''),
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      'pending'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
