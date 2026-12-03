CREATE TABLE public.couriers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  tracking_url_template text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.shipping_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  courier_id uuid REFERENCES public.couriers (id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.shipping_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.shipping_zone_regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipping_zone_id uuid NOT NULL REFERENCES public.shipping_zones (id) ON DELETE RESTRICT,
  country_code text NOT NULL,
  postal_pattern text
);

CREATE TABLE public.charge_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  charge_type text NOT NULL CHECK (charge_type IN ('delivery', 'failed_delivery')),
  is_active boolean NOT NULL DEFAULT true,
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.vat_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  rate_bps integer NOT NULL CHECK (rate_bps >= 0),
  is_active boolean NOT NULL DEFAULT false,
  effective_from timestamptz,
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_variants
  ADD CONSTRAINT product_variants_vat_rate_id_fkey
  FOREIGN KEY (vat_rate_id) REFERENCES public.vat_rates (id) ON DELETE RESTRICT;

CREATE TABLE public.charge_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charge_definition_id uuid NOT NULL REFERENCES public.charge_definitions (id) ON DELETE RESTRICT,
  priority integer NOT NULL DEFAULT 0,
  product_id uuid REFERENCES public.products (id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories (id) ON DELETE RESTRICT,
  variant_id uuid REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  warehouse_id uuid REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  shipping_method_id uuid REFERENCES public.shipping_methods (id) ON DELETE RESTRICT,
  shipping_zone_id uuid REFERENCES public.shipping_zones (id) ON DELETE RESTRICT,
  min_quantity integer,
  max_quantity integer,
  min_weight_grams integer,
  max_weight_grams integer,
  calculation text NOT NULL CHECK (calculation IN ('flat', 'per_unit', 'per_kg')),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  vat_rate_id uuid REFERENCES public.vat_rates (id) ON DELETE RESTRICT,
  effective_from timestamptz,
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.charge_rule_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charge_rule_id uuid NOT NULL REFERENCES public.charge_rules (id) ON DELETE RESTRICT,
  min_quantity integer NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0)
);

CREATE TABLE public.fulfillment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  reseller_order_reference text NOT NULL,
  destination_type text NOT NULL CHECK (destination_type IN ('end_customer', 'reseller_address')),
  reseller_address_id uuid REFERENCES public.reseller_addresses (id) ON DELETE RESTRICT,
  packaging_mode text NOT NULL CHECK (packaging_mode IN ('reseller_branded', 'operational')),
  brand_name_snapshot text,
  branding_details_snapshot text,
  logo_storage_path_snapshot text,
  special_instructions text,
  status text NOT NULL CHECK (status IN (
    'pending', 'confirmed', 'awaiting_payment', 'ready_for_picking', 'picking', 'picked',
    'packing', 'packed', 'ready_for_dispatch', 'dispatched', 'in_transit', 'delivered',
    'failed_delivery', 'returned', 'cancelled'
  )),
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  delivery_net_minor bigint,
  adjustment_net_minor bigint NOT NULL DEFAULT 0,
  delivery_collection_timing text CHECK (delivery_collection_timing IS NULL OR delivery_collection_timing IN (
    'before_fulfillment_confirmation', 'before_dispatch', 'after_outcome', 'invoiced_separately'
  )),
  delivery_payment_status text NOT NULL DEFAULT 'unconfigured' CHECK (delivery_payment_status IN (
    'unconfigured', 'quoted_unpaid', 'paid'
  )),
  vat_minor bigint NOT NULL DEFAULT 0,
  grand_gross_minor bigint,
  submitted_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (destination_type = 'end_customer' AND packaging_mode = 'reseller_branded' AND reseller_address_id IS NULL)
    OR (destination_type = 'reseller_address' AND packaging_mode = 'operational' AND reseller_address_id IS NOT NULL)
  )
);

CREATE INDEX fulfillment_requests_status ON public.fulfillment_requests (status);
CREATE INDEX fulfillment_requests_reseller ON public.fulfillment_requests (reseller_profile_id);

CREATE TABLE public.fulfillment_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  stock_allocation_id uuid NOT NULL REFERENCES public.stock_allocations (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  product_name_snapshot text NOT NULL,
  sku_snapshot text NOT NULL,
  variant_name_snapshot text NOT NULL,
  wholesale_net_minor bigint NOT NULL,
  vat_amount_minor bigint NOT NULL,
  wholesale_gross_minor bigint NOT NULL
);

CREATE TABLE public.fulfillment_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL UNIQUE REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  recipient_name text NOT NULL,
  phone text,
  phone_alt text,
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  region text,
  postal_code text NOT NULL,
  country_code text NOT NULL DEFAULT 'GB',
  delivery_instructions text
);

CREATE TABLE public.fulfillment_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  from_status text,
  to_status text NOT NULL,
  actor_profile_id uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.fulfillment_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  charge_type text NOT NULL CHECK (charge_type IN ('delivery', 'failed_delivery')),
  charge_status text NOT NULL CHECK (charge_status IN ('quoted', 'charged', 'not_configured')),
  charge_rule_id uuid REFERENCES public.charge_rules (id) ON DELETE RESTRICT,
  description text NOT NULL DEFAULT '',
  net_amount_minor bigint,
  vat_rate_bps integer,
  vat_amount_minor bigint,
  gross_amount_minor bigint,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (charge_type = 'delivery' AND charge_status = 'quoted')
    OR (charge_type = 'failed_delivery' AND charge_status IN ('charged', 'not_configured'))
  ),
  CHECK (
    (charge_status = 'not_configured' AND net_amount_minor IS NULL AND vat_amount_minor IS NULL AND gross_amount_minor IS NULL)
    OR (charge_status IN ('quoted', 'charged') AND net_amount_minor IS NOT NULL AND vat_amount_minor IS NOT NULL AND gross_amount_minor IS NOT NULL)
  )
);

CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  courier_id uuid REFERENCES public.couriers (id) ON DELETE RESTRICT,
  shipping_method_id uuid REFERENCES public.shipping_methods (id) ON DELETE RESTRICT,
  tracking_number text,
  status text NOT NULL CHECK (status IN ('ready', 'dispatched', 'in_transit', 'delivered', 'failed', 'returned')),
  dispatched_at timestamptz,
  delivered_at timestamptz,
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX shipments_tracking_number ON public.shipments (tracking_number);

CREATE TABLE public.shipment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments (id) ON DELETE RESTRICT,
  status text NOT NULL,
  description text NOT NULL DEFAULT '',
  happened_at timestamptz NOT NULL DEFAULT now(),
  actor_profile_id uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  source text NOT NULL DEFAULT 'staff' CHECK (source IN ('staff', 'courier_api')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  purchase_id uuid REFERENCES public.purchases (id) ON DELETE RESTRICT,
  fulfillment_request_id uuid REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  actor_profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((purchase_id IS NOT NULL) <> (fulfillment_request_id IS NOT NULL))
);

CREATE TRIGGER fulfillment_requests_set_updated_at
  BEFORE UPDATE ON public.fulfillment_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER shipments_set_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
