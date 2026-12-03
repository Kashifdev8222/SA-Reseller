-- Catalog read model, reservation and purchase functions, and a starter UK catalog.
-- VAT stays unregistered. No checkout duration, delivery price, or payment provider is stored.

CREATE OR REPLACE VIEW public.catalog_cards AS
SELECT
  p.id,
  p.name,
  p.slug,
  p.description,
  p.status,
  p.packing_notes,
  p.created_at,
  c.id AS category_id,
  c.name AS category_name,
  c.slug AS category_slug,
  b.id AS brand_id,
  b.name AS brand_name,
  b.slug AS brand_slug,
  min(v.wholesale_price_minor) AS wholesale_from_minor,
  min(v.suggested_retail_minor) AS retail_from_minor,
  coalesce(sum(
    greatest(
      bal.on_hand - bal.reserved_quantity - bal.payment_hold_quantity - bal.allocated_quantity,
      0
    )
  ), 0)::integer AS available_quantity
FROM public.products p
LEFT JOIN public.categories c ON c.id = p.category_id
LEFT JOIN public.brands b ON b.id = p.brand_id
LEFT JOIN public.product_variants v ON v.product_id = p.id AND v.status = 'active'
LEFT JOIN public.inventory_balances bal ON bal.variant_id = v.id
GROUP BY p.id, c.id, c.name, c.slug, b.id, b.name, b.slug;

CREATE OR REPLACE FUNCTION public.create_reservation(
  p_reseller_profile_id uuid,
  p_variant_id uuid,
  p_warehouse_id uuid,
  p_quantity integer,
  p_actor_profile_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_warehouse uuid;
  v_price bigint;
  v_hours integer;
  v_expires timestamptz;
  v_available integer;
  v_vat boolean;
  v_reservation_id uuid;
  v_gross bigint;
  bal public.inventory_balances%ROWTYPE;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.reseller_profiles
    WHERE id = p_reseller_profile_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  SELECT v.wholesale_price_minor INTO v_price
  FROM public.product_variants v
  JOIN public.products p ON p.id = v.product_id
  WHERE v.id = p_variant_id
    AND v.status = 'active'
    AND v.reservation_eligible
    AND p.status = 'active';

  IF v_price IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  SELECT duration_hours INTO v_hours
  FROM public.reservation_policies
  WHERE is_enabled
  ORDER BY effective_from DESC
  LIMIT 1;

  IF v_hours IS DISTINCT FROM 72 THEN
    RAISE EXCEPTION 'NOT_CONFIGURED' USING ERRCODE = 'P0001';
  END IF;

  SELECT vat_registered INTO v_vat FROM public.tax_settings LIMIT 1;
  IF coalesce(v_vat, false) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED' USING ERRCODE = 'P0001';
  END IF;

  v_warehouse := p_warehouse_id;
  IF v_warehouse IS NULL THEN
    SELECT id INTO v_warehouse FROM public.warehouses WHERE is_default AND is_active LIMIT 1;
  END IF;
  IF v_warehouse IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.warehouses WHERE id = v_warehouse AND is_active
  ) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO bal
  FROM public.inventory_balances
  WHERE warehouse_id = v_warehouse AND variant_id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    v_available := 0;
  ELSE
    v_available := bal.on_hand - bal.reserved_quantity - bal.payment_hold_quantity - bal.allocated_quantity;
  END IF;

  IF v_available < p_quantity THEN
    RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
  END IF;

  v_expires := now() + make_interval(hours => v_hours);
  v_gross := v_price * p_quantity;

  INSERT INTO public.reservations (
    reseller_profile_id, status, expires_at, policy_snapshot
  ) VALUES (
    p_reseller_profile_id, 'active', v_expires, jsonb_build_object('durationHours', v_hours)
  ) RETURNING id INTO v_reservation_id;

  INSERT INTO public.reservation_items (
    reservation_id, variant_id, warehouse_id, quantity,
    wholesale_price_minor, currency_code, net_amount_minor, vat_amount_minor, gross_amount_minor,
    expires_at, status
  ) VALUES (
    v_reservation_id, p_variant_id, v_warehouse, p_quantity,
    v_price, 'GBP', v_gross, 0, v_gross,
    v_expires, 'active'
  );

  PERFORM public.apply_inventory_movement(
    v_warehouse, p_variant_id, 'reservation_hold',
    0, p_quantity, 0, 0,
    'reservation', v_reservation_id, NULL, p_actor_profile_id
  );

  RETURN jsonb_build_object(
    'id', v_reservation_id,
    'status', 'active',
    'expiresAt', v_expires,
    'quantity', p_quantity,
    'warehouseId', v_warehouse,
    'variantId', p_variant_id,
    'wholesalePriceMinor', v_price,
    'netMinor', v_gross,
    'vatMinor', 0,
    'grossMinor', v_gross,
    'currencyCode', 'GBP'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_reservation(
  p_reservation_id uuid,
  p_actor_profile_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item public.reservation_items%ROWTYPE;
  v_release integer;
BEGIN
  SELECT * INTO item
  FROM public.reservation_items
  WHERE reservation_id = p_reservation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF item.status <> 'active' OR item.quantity_in_checkout > 0 THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  v_release := item.quantity - item.quantity_converted - item.quantity_in_checkout;
  IF v_release < 0 THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  IF v_release > 0 THEN
    PERFORM public.apply_inventory_movement(
      item.warehouse_id, item.variant_id, 'reservation_release',
      0, -v_release, 0, 0,
      'reservation', p_reservation_id, NULL, p_actor_profile_id
    );
  END IF;

  UPDATE public.reservation_items SET status = 'cancelled' WHERE id = item.id;
  UPDATE public.reservations SET status = 'cancelled' WHERE id = p_reservation_id;

  RETURN jsonb_build_object('id', p_reservation_id, 'status', 'cancelled', 'releasedQuantity', v_release);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_purchase(
  p_reseller_profile_id uuid,
  p_variant_id uuid,
  p_warehouse_id uuid,
  p_quantity integer,
  p_reservation_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_warehouse uuid;
  v_price bigint;
  v_gross bigint;
  v_available integer;
  v_purchase_id uuid;
  v_item_id uuid;
  v_reservation_item uuid;
  bal public.inventory_balances%ROWTYPE;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.reseller_profiles
    WHERE id = p_reseller_profile_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (SELECT 1 FROM public.tax_settings WHERE vat_registered) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED' USING ERRCODE = 'P0001';
  END IF;

  v_warehouse := p_warehouse_id;

  IF p_reservation_id IS NOT NULL THEN
    SELECT ri.id, ri.warehouse_id, ri.wholesale_price_minor
      INTO v_reservation_item, v_warehouse, v_price
    FROM public.reservation_items ri
    JOIN public.reservations r ON r.id = ri.reservation_id
    WHERE r.id = p_reservation_id
      AND r.reseller_profile_id = p_reseller_profile_id
      AND ri.variant_id = p_variant_id
      AND r.status = 'active'
      AND ri.status = 'active'
      AND r.expires_at > now()
    FOR UPDATE OF ri;

    IF v_reservation_item IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    IF (
      SELECT quantity - quantity_converted - quantity_in_checkout
      FROM public.reservation_items WHERE id = v_reservation_item
    ) < p_quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    SELECT v.wholesale_price_minor INTO v_price
    FROM public.product_variants v
    JOIN public.products p ON p.id = v.product_id
    WHERE v.id = p_variant_id AND v.status = 'active' AND p.status = 'active';

    IF v_price IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    IF v_warehouse IS NULL THEN
      SELECT id INTO v_warehouse FROM public.warehouses WHERE is_default AND is_active LIMIT 1;
    END IF;
    IF v_warehouse IS NULL THEN
      RAISE EXCEPTION 'NOT_CONFIGURED' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO bal
    FROM public.inventory_balances
    WHERE warehouse_id = v_warehouse AND variant_id = p_variant_id
    FOR UPDATE;

    v_available := CASE
      WHEN NOT FOUND THEN 0
      ELSE bal.on_hand - bal.reserved_quantity - bal.payment_hold_quantity - bal.allocated_quantity
    END;

    IF v_available < p_quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_gross := v_price * p_quantity;

  INSERT INTO public.purchases (
    reseller_profile_id, status, currency_code, net_minor, vat_minor, gross_minor
  ) VALUES (
    p_reseller_profile_id, 'awaiting_payment', 'GBP', v_gross, 0, v_gross
  ) RETURNING id INTO v_purchase_id;

  INSERT INTO public.purchase_items (
    purchase_id, variant_id, warehouse_id, reservation_item_id, quantity,
    wholesale_price_minor, net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor
  ) VALUES (
    v_purchase_id, p_variant_id, v_warehouse, v_reservation_item, p_quantity,
    v_price, v_gross, NULL, 0, v_gross
  ) RETURNING id INTO v_item_id;

  RETURN jsonb_build_object(
    'id', v_purchase_id,
    'itemId', v_item_id,
    'status', 'awaiting_payment',
    'quantity', p_quantity,
    'wholesalePriceMinor', v_price,
    'netMinor', v_gross,
    'vatMinor', 0,
    'grossMinor', v_gross,
    'currencyCode', 'GBP',
    'allocated', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_reservation(uuid, uuid, uuid, integer, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_reservation(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_purchase(uuid, uuid, uuid, integer, uuid) FROM PUBLIC;
REVOKE ALL ON public.catalog_cards FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT ON public.catalog_cards TO service_role;
    GRANT EXECUTE ON FUNCTION public.create_reservation(uuid, uuid, uuid, integer, uuid) TO service_role;
    GRANT EXECUTE ON FUNCTION public.cancel_reservation(uuid, uuid) TO service_role;
    GRANT EXECUTE ON FUNCTION public.create_purchase(uuid, uuid, uuid, integer, uuid) TO service_role;
  END IF;
END $$;

INSERT INTO public.categories (id, name, slug, sort_order) VALUES
  ('10000000-0000-4000-8000-000000000011', 'Home', 'home', 1),
  ('10000000-0000-4000-8000-000000000012', 'Home fragrance', 'home-fragrance', 2),
  ('10000000-0000-4000-8000-000000000013', 'Stationery', 'stationery', 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.brands (id, name, slug) VALUES
  ('10000000-0000-4000-8000-000000000021', 'Northloom', 'northloom'),
  ('10000000-0000-4000-8000-000000000022', 'Harbour & Co', 'harbour-and-co')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.warehouses (id, code, name, line1, city, postal_code, country_code, is_default)
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'HQ',
  'SA Warehouse',
  'Main warehouse',
  'London',
  'E1',
  'GB',
  true
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.products (id, category_id, brand_id, name, slug, description, status) VALUES
  ('10000000-0000-4000-8000-000000000031', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000021', 'Stoneware mug', 'stoneware-mug', 'A speckled everyday mug, packed one unit per inner wrap.', 'active'),
  ('10000000-0000-4000-8000-000000000032', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000022', 'Cotton tote', 'cotton-tote', 'An unbleached cotton tote with reinforced handles.', 'active'),
  ('10000000-0000-4000-8000-000000000033', '10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000021', 'Cedar candle', 'cedar-candle', 'A cedar-scented candle in a smoked glass jar.', 'active'),
  ('10000000-0000-4000-8000-000000000034', '10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000022', 'Linen notebook', 'linen-notebook', 'A stitched linen notebook with plain paper.', 'active'),
  ('10000000-0000-4000-8000-000000000035', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000022', 'Glass carafe', 'glass-carafe', 'A one-litre glass carafe with a cork stopper.', 'active'),
  ('10000000-0000-4000-8000-000000000036', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000021', 'Wool throw', 'wool-throw', 'A folded wool throw. Currently waiting on the next receipt.', 'active')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_variants (
  id, product_id, sku, name, wholesale_price_minor, suggested_retail_minor, status
) VALUES
  ('10000000-0000-4000-8000-000000000041', '10000000-0000-4000-8000-000000000031', 'MUG-STONE', 'Default', 650, 1400, 'active'),
  ('10000000-0000-4000-8000-000000000042', '10000000-0000-4000-8000-000000000032', 'TOTE-COTTON', 'Default', 450, 1200, 'active'),
  ('10000000-0000-4000-8000-000000000043', '10000000-0000-4000-8000-000000000033', 'CANDLE-CEDAR', 'Default', 900, 2200, 'active'),
  ('10000000-0000-4000-8000-000000000044', '10000000-0000-4000-8000-000000000034', 'NOTE-LINEN', 'Default', 350, 900, 'active'),
  ('10000000-0000-4000-8000-000000000045', '10000000-0000-4000-8000-000000000035', 'CARAFE-GLASS', 'Default', 1800, 3800, 'active'),
  ('10000000-0000-4000-8000-000000000046', '10000000-0000-4000-8000-000000000036', 'THROW-WOOL', 'Default', 4200, 8900, 'active')
ON CONFLICT (sku) DO NOTHING;

DO $$
DECLARE
  pair record;
BEGIN
  FOR pair IN
    SELECT *
    FROM (VALUES
      ('10000000-0000-4000-8000-000000000041'::uuid, 48),
      ('10000000-0000-4000-8000-000000000042'::uuid, 36),
      ('10000000-0000-4000-8000-000000000043'::uuid, 20),
      ('10000000-0000-4000-8000-000000000044'::uuid, 60),
      ('10000000-0000-4000-8000-000000000045'::uuid, 12)
    ) AS stock(variant_id, quantity)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.inventory_balances
      WHERE warehouse_id = '10000000-0000-4000-8000-000000000001'
        AND variant_id = pair.variant_id
    ) THEN
      PERFORM public.apply_inventory_movement(
        '10000000-0000-4000-8000-000000000001',
        pair.variant_id,
        'receipt',
        pair.quantity, 0, 0, 0,
        'seed', NULL, 'Opening stock', NULL
      );
    END IF;
  END LOOP;
END $$;
