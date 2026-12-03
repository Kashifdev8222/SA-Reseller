CREATE TABLE public.tax_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  country_code text NOT NULL DEFAULT 'GB' CHECK (country_code = 'GB'),
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  currency_symbol text NOT NULL DEFAULT '£' CHECK (currency_symbol = '£'),
  locale text NOT NULL DEFAULT 'en-GB' CHECK (locale = 'en-GB'),
  vat_registered boolean NOT NULL DEFAULT false,
  vat_number text,
  price_entry_mode text CHECK (price_entry_mode IS NULL OR price_entry_mode IN ('exclusive', 'inclusive')),
  updated_by uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (vat_registered = false OR vat_number IS NOT NULL)
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  purchase_id uuid REFERENCES public.purchases (id) ON DELETE RESTRICT,
  fulfillment_request_id uuid REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  status text NOT NULL CHECK (status IN (
    'pending', 'paid', 'failed', 'cancelled', 'partially_refunded', 'refunded'
  )),
  provider_code text,
  provider_reference text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (purchase_id IS NOT NULL OR fulfillment_request_id IS NOT NULL)
);

CREATE INDEX payments_status ON public.payments (status);

CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments (id) ON DELETE RESTRICT,
  status text NOT NULL,
  note text,
  actor_profile_id uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  number text NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('issued', 'paid', 'void', 'partially_refunded')),
  purchase_id uuid REFERENCES public.purchases (id) ON DELETE RESTRICT,
  fulfillment_request_id uuid REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  net_minor bigint NOT NULL,
  vat_minor bigint NOT NULL,
  gross_minor bigint NOT NULL,
  price_entry_mode text CHECK (price_entry_mode IS NULL OR price_entry_mode IN ('exclusive', 'inclusive')),
  vat_registered_snapshot boolean NOT NULL,
  vat_number_snapshot text,
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz,
  bill_to_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE public.invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices (id) ON DELETE RESTRICT,
  line_type text NOT NULL CHECK (line_type IN ('product', 'delivery', 'failed_delivery', 'adjustment', 'vat')),
  description text NOT NULL,
  quantity integer,
  unit_net_minor bigint,
  vat_rate_bps integer,
  vat_amount_minor bigint NOT NULL,
  line_gross_minor bigint NOT NULL,
  reference_type text,
  reference_id uuid
);

CREATE TABLE public.reseller_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_profile_id uuid NOT NULL REFERENCES public.reseller_profiles (id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  entry_type text NOT NULL CHECK (entry_type IN ('invoice', 'payment', 'refund', 'adjustment')),
  amount_minor bigint NOT NULL,
  balance_after_minor bigint NOT NULL,
  currency_code text NOT NULL DEFAULT 'GBP' CHECK (currency_code = 'GBP'),
  reference_type text,
  reference_id uuid
);

CREATE TABLE public.return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fulfillment_request_id uuid NOT NULL REFERENCES public.fulfillment_requests (id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('requested', 'received', 'rejected', 'completed')),
  reason text NOT NULL,
  outcome text CHECK (outcome IS NULL OR outcome IN ('restock', 'write_off', 'hold')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.return_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id uuid NOT NULL REFERENCES public.return_requests (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  condition_note text
);

CREATE TABLE public.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.payments (id) ON DELETE RESTRICT,
  invoice_id uuid REFERENCES public.invoices (id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  status text NOT NULL CHECK (status IN ('required', 'pending', 'completed', 'failed', 'cancelled')),
  reason text NOT NULL,
  actor_profile_id uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (payment_id IS NOT NULL OR invoice_id IS NOT NULL)
);
