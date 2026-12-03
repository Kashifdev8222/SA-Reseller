CREATE TABLE public.reservation_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled boolean NOT NULL DEFAULT true,
  duration_hours integer NOT NULL CHECK (duration_hours = 72),
  effective_from timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN (
    'active', 'in_checkout', 'expired', 'cancelled', 'converted', 'partially_converted'
  )),
  expires_at timestamptz NOT NULL,
  policy_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reservations_active_expiry
  ON public.reservations (expires_at)
  WHERE status IN ('active', 'in_checkout');

CREATE TABLE public.reservation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.reservations (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  quantity_converted integer NOT NULL DEFAULT 0 CHECK (quantity_converted >= 0),
  quantity_in_checkout integer NOT NULL DEFAULT 0 CHECK (quantity_in_checkout >= 0),
  wholesale_price_minor bigint NOT NULL CHECK (wholesale_price_minor >= 0),
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  net_amount_minor bigint NOT NULL,
  vat_amount_minor bigint NOT NULL,
  gross_amount_minor bigint NOT NULL,
  expires_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'in_checkout', 'expired', 'cancelled', 'converted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantity_converted + quantity_in_checkout <= quantity)
);

CREATE TABLE public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN (
    'awaiting_payment', 'confirmed', 'partially_fulfilled', 'fulfilled',
    'cancelled', 'refund_required', 'refunded'
  )),
  checkout_expires_at timestamptz,
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  net_minor bigint NOT NULL DEFAULT 0,
  vat_minor bigint NOT NULL DEFAULT 0,
  gross_minor bigint NOT NULL DEFAULT 0,
  notes text,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.purchases (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  reservation_item_id uuid REFERENCES public.reservation_items (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  quantity_fulfilled integer NOT NULL DEFAULT 0 CHECK (quantity_fulfilled >= 0),
  wholesale_price_minor bigint NOT NULL CHECK (wholesale_price_minor >= 0),
  net_amount_minor bigint NOT NULL,
  vat_rate_bps integer,
  vat_amount_minor bigint NOT NULL,
  gross_amount_minor bigint NOT NULL,
  CHECK (quantity_fulfilled <= quantity)
);

CREATE TABLE public.stock_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  purchase_item_id uuid NOT NULL REFERENCES public.purchase_items (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  source text NOT NULL CHECK (source IN ('direct_purchase', 'reservation_conversion')),
  quantity_allocated integer NOT NULL CHECK (quantity_allocated >= 0),
  quantity_committed integer NOT NULL DEFAULT 0 CHECK (quantity_committed >= 0),
  quantity_fulfilled integer NOT NULL DEFAULT 0 CHECK (quantity_fulfilled >= 0),
  quantity_released integer NOT NULL DEFAULT 0 CHECK (quantity_released >= 0),
  status text NOT NULL CHECK (status IN ('active', 'partially_fulfilled', 'fulfilled', 'released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (quantity_committed + quantity_fulfilled + quantity_released <= quantity_allocated)
);

CREATE TABLE public.purchase_payment_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_item_id uuid NOT NULL REFERENCES public.purchase_items (id) ON DELETE RESTRICT,
  reservation_item_id uuid REFERENCES public.reservation_items (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL CHECK (status IN ('active', 'converted', 'released', 'expired')),
  expires_at timestamptz NOT NULL,
  release_reason text CHECK (release_reason IS NULL OR release_reason IN (
    'payment_failed', 'cancelled', 'expired', 'reservation_lost'
  )),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX purchase_payment_holds_one_active
  ON public.purchase_payment_holds (purchase_item_id)
  WHERE status = 'active';

CREATE TRIGGER reservations_set_updated_at
  BEFORE UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER purchases_set_updated_at
  BEFORE UPDATE ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER stock_allocations_set_updated_at
  BEFORE UPDATE ON public.stock_allocations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
