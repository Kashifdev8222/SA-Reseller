CREATE TABLE public.warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  line1 text,
  line2 text,
  city text,
  region text,
  postal_code text,
  country_code text NOT NULL DEFAULT 'GB',
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX warehouses_one_default ON public.warehouses (is_default) WHERE is_default;

CREATE TABLE public.warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  UNIQUE (warehouse_id, code)
);

CREATE TABLE public.warehouse_assignments (
  profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, warehouse_id)
);

CREATE TABLE public.inventory_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  payment_hold_quantity integer NOT NULL DEFAULT 0 CHECK (payment_hold_quantity >= 0),
  allocated_quantity integer NOT NULL DEFAULT 0 CHECK (allocated_quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (warehouse_id, variant_id),
  CHECK (on_hand >= reserved_quantity + payment_hold_quantity + allocated_quantity)
);

CREATE TABLE public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL REFERENCES public.warehouses (id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants (id) ON DELETE RESTRICT,
  movement_type text NOT NULL CHECK (movement_type IN (
    'receipt', 'adjustment', 'reservation_hold', 'reservation_release',
    'payment_hold', 'payment_hold_release', 'payment_hold_to_allocation',
    'allocation_release', 'dispatch', 'return_restock', 'write_off'
  )),
  on_hand_delta integer NOT NULL,
  reserved_delta integer NOT NULL,
  payment_hold_delta integer NOT NULL,
  allocated_delta integer NOT NULL,
  on_hand_after integer NOT NULL CHECK (on_hand_after >= 0),
  reserved_after integer NOT NULL CHECK (reserved_after >= 0),
  payment_hold_after integer NOT NULL CHECK (payment_hold_after >= 0),
  allocated_after integer NOT NULL CHECK (allocated_after >= 0),
  reference_type text,
  reference_id uuid,
  reason text,
  actor_profile_id uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (on_hand_after >= reserved_after + payment_hold_after + allocated_after),
  CHECK (
    movement_type NOT IN ('adjustment', 'write_off')
    OR (reason IS NOT NULL AND btrim(reason) <> '')
  )
);

CREATE OR REPLACE FUNCTION public.apply_inventory_movement(
  p_warehouse_id uuid,
  p_variant_id uuid,
  p_movement_type text,
  p_on_hand_delta integer,
  p_reserved_delta integer,
  p_payment_hold_delta integer,
  p_allocated_delta integer,
  p_reference_type text,
  p_reference_id uuid,
  p_reason text,
  p_actor_profile_id uuid
) RETURNS public.inventory_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bal public.inventory_balances%ROWTYPE;
  next_on_hand integer;
  next_reserved integer;
  next_hold integer;
  next_allocated integer;
  movement public.inventory_movements%ROWTYPE;
BEGIN
  IF p_movement_type IN ('adjustment', 'write_off') AND (p_reason IS NULL OR btrim(p_reason) = '') THEN
    RAISE EXCEPTION 'A reason is required' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO bal
  FROM public.inventory_balances
  WHERE warehouse_id = p_warehouse_id AND variant_id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_movement_type <> 'receipt' THEN
      RAISE EXCEPTION 'Inventory balance not found' USING ERRCODE = 'P0002';
    END IF;
    next_on_hand := p_on_hand_delta;
    next_reserved := p_reserved_delta;
    next_hold := p_payment_hold_delta;
    next_allocated := p_allocated_delta;
    INSERT INTO public.inventory_balances (
      warehouse_id, variant_id, on_hand, reserved_quantity, payment_hold_quantity, allocated_quantity
    ) VALUES (
      p_warehouse_id, p_variant_id, next_on_hand, next_reserved, next_hold, next_allocated
    );
  ELSE
    next_on_hand := bal.on_hand + p_on_hand_delta;
    next_reserved := bal.reserved_quantity + p_reserved_delta;
    next_hold := bal.payment_hold_quantity + p_payment_hold_delta;
    next_allocated := bal.allocated_quantity + p_allocated_delta;
    UPDATE public.inventory_balances
    SET on_hand = next_on_hand,
        reserved_quantity = next_reserved,
        payment_hold_quantity = next_hold,
        allocated_quantity = next_allocated,
        updated_at = now()
    WHERE id = bal.id;
  END IF;

  INSERT INTO public.inventory_movements (
    warehouse_id, variant_id, movement_type,
    on_hand_delta, reserved_delta, payment_hold_delta, allocated_delta,
    on_hand_after, reserved_after, payment_hold_after, allocated_after,
    reference_type, reference_id, reason, actor_profile_id
  ) VALUES (
    p_warehouse_id, p_variant_id, p_movement_type,
    p_on_hand_delta, p_reserved_delta, p_payment_hold_delta, p_allocated_delta,
    next_on_hand, next_reserved, next_hold, next_allocated,
    p_reference_type, p_reference_id, p_reason, p_actor_profile_id
  ) RETURNING * INTO movement;

  RETURN movement;
END;
$$;

CREATE TRIGGER warehouses_set_updated_at
  BEFORE UPDATE ON public.warehouses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
