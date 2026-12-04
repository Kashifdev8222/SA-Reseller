-- Temporary choices until tonight's confirmation: Stripe, a 30-minute checkout hold, and UK tracked.
-- No delivery price is stored. A missing price still blocks fulfillment confirmation.

UPDATE public.platform_settings
SET value = '30'::jsonb
WHERE key = 'checkout_hold_minutes';

INSERT INTO public.couriers (name, code, is_active)
VALUES ('Royal Mail', 'royal-mail', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.shipping_methods (courier_id, code, name, is_active)
SELECT id, 'uk-tracked', 'UK tracked', true
FROM public.couriers
WHERE code = 'royal-mail'
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION public.release_wholesale_checkout(
  p_purchase_id uuid,
  p_reason text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hold public.purchase_payment_holds%ROWTYPE;
  v_reservation_id uuid;
  v_expires timestamptz;
  v_status text;
  v_live boolean;
  v_reason text;
  v_count integer := 0;
BEGIN
  IF p_reason IS NULL OR p_reason NOT IN ('payment_failed', 'cancelled', 'expired', 'reservation_lost') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: The hold release reason is not valid.' USING ERRCODE = 'P0001';
  END IF;

  FOR v_hold IN
    SELECT h.*
    FROM public.purchase_payment_holds h
    JOIN public.purchase_items pi ON pi.id = h.purchase_item_id
    WHERE pi.purchase_id = p_purchase_id
      AND h.status = 'active'
    ORDER BY h.id
    FOR UPDATE OF h
  LOOP
    v_live := false;
    v_reservation_id := NULL;

    IF v_hold.reservation_item_id IS NOT NULL THEN
      SELECT r.id, r.expires_at, r.status
      INTO v_reservation_id, v_expires, v_status
      FROM public.reservation_items ri
      JOIN public.reservations r ON r.id = ri.reservation_id
      WHERE ri.id = v_hold.reservation_item_id
      FOR UPDATE OF ri;

      v_live := v_reservation_id IS NOT NULL
        AND v_expires > now()
        AND v_status IN ('active', 'in_checkout');

      UPDATE public.reservation_items
      SET quantity_in_checkout = greatest(0, quantity_in_checkout - v_hold.quantity),
          status = CASE
            WHEN greatest(0, quantity_in_checkout - v_hold.quantity) = 0 AND status = 'in_checkout' AND v_live THEN 'active'
            ELSE status
          END
      WHERE id = v_hold.reservation_item_id;
    END IF;

    IF v_live THEN
      PERFORM public.apply_inventory_movement(
        v_hold.warehouse_id, v_hold.variant_id, 'payment_hold_release',
        0, v_hold.quantity, -v_hold.quantity, 0,
        'purchase', p_purchase_id, p_reason, NULL
      );
      v_reason := p_reason;
    ELSE
      PERFORM public.apply_inventory_movement(
        v_hold.warehouse_id, v_hold.variant_id, 'payment_hold_release',
        0, 0, -v_hold.quantity, 0,
        'purchase', p_purchase_id, p_reason, NULL
      );
      v_reason := CASE WHEN v_hold.reservation_item_id IS NOT NULL THEN 'reservation_lost' ELSE p_reason END;
    END IF;

    UPDATE public.purchase_payment_holds
    SET status = CASE WHEN p_reason = 'expired' THEN 'expired' ELSE 'released' END,
        release_reason = v_reason
    WHERE id = v_hold.id;

    v_count := v_count + 1;
  END LOOP;

  IF v_reservation_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.reservation_items
    WHERE reservation_id = v_reservation_id AND status = 'in_checkout'
  ) THEN
    UPDATE public.reservations
    SET status = 'active'
    WHERE id = v_reservation_id AND status = 'in_checkout';
  END IF;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_wholesale_checkout(
  p_reseller_profile_id uuid,
  p_purchase_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase public.purchases%ROWTYPE;
  v_item public.purchase_items%ROWTYPE;
  v_minutes integer;
  v_expires timestamptz;
  v_active integer;
  v_items integer;
  v_available integer;
  v_remaining integer;
  v_reservation public.reservations%ROWTYPE;
  bal public.inventory_balances%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.reseller_profiles
    WHERE id = p_reseller_profile_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (SELECT 1 FROM public.tax_settings WHERE vat_registered) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: VAT registration is not configured.' USING ERRCODE = 'P0001';
  END IF;

  SELECT CASE
    WHEN jsonb_typeof(value) = 'number' THEN (value #>> '{}')::integer
    ELSE NULL
  END
  INTO v_minutes
  FROM public.platform_settings
  WHERE key = 'checkout_hold_minutes';

  IF v_minutes IS NULL OR v_minutes < 1 THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: The checkout hold length has not been chosen.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_purchase
  FROM public.purchases
  WHERE id = p_purchase_id
  FOR UPDATE;

  IF NOT FOUND OR v_purchase.reseller_profile_id IS DISTINCT FROM p_reseller_profile_id THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF v_purchase.status IS DISTINCT FROM 'awaiting_payment' THEN
    RAISE EXCEPTION 'CONFLICT: That purchase can no longer be paid.' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE h.id IS NOT NULL AND h.expires_at > now())::integer
  INTO v_items, v_active
  FROM public.purchase_items pi
  LEFT JOIN public.purchase_payment_holds h
    ON h.purchase_item_id = pi.id AND h.status = 'active'
  WHERE pi.purchase_id = v_purchase.id;

  IF v_items = 0 THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF v_active = v_items THEN
    SELECT min(h.expires_at) INTO v_expires
    FROM public.purchase_payment_holds h
    JOIN public.purchase_items pi ON pi.id = h.purchase_item_id
    WHERE pi.purchase_id = v_purchase.id AND h.status = 'active';

    RETURN jsonb_build_object(
      'purchaseId', v_purchase.id,
      'grossMinor', v_purchase.gross_minor,
      'currencyCode', 'GBP',
      'expiresAt', v_expires,
      'reused', true
    );
  END IF;

  IF v_active > 0 THEN
    RAISE EXCEPTION 'CONFLICT: That purchase already has a checkout hold.' USING ERRCODE = 'P0001';
  END IF;

  v_expires := now() + make_interval(mins => v_minutes);

  FOR v_item IN
    SELECT * FROM public.purchase_items
    WHERE purchase_id = v_purchase.id
    ORDER BY id
    FOR UPDATE
  LOOP
    IF v_item.reservation_item_id IS NOT NULL THEN
      SELECT r.* INTO v_reservation
      FROM public.reservation_items ri
      JOIN public.reservations r ON r.id = ri.reservation_id
      WHERE ri.id = v_item.reservation_item_id
      FOR UPDATE OF ri;

      IF NOT FOUND OR v_reservation.expires_at <= now() OR v_reservation.status NOT IN ('active', 'in_checkout') THEN
        RAISE EXCEPTION 'CONFLICT: That reservation has ended.' USING ERRCODE = 'P0001';
      END IF;

      SELECT quantity - quantity_converted - quantity_in_checkout
      INTO v_remaining
      FROM public.reservation_items
      WHERE id = v_item.reservation_item_id;

      IF v_remaining < v_item.quantity THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
      END IF;

      PERFORM public.apply_inventory_movement(
        v_item.warehouse_id, v_item.variant_id, 'payment_hold',
        0, -v_item.quantity, v_item.quantity, 0,
        'purchase', v_purchase.id, NULL, NULL
      );

      UPDATE public.reservation_items
      SET quantity_in_checkout = quantity_in_checkout + v_item.quantity,
          status = 'in_checkout'
      WHERE id = v_item.reservation_item_id;

      UPDATE public.reservations
      SET status = 'in_checkout'
      WHERE id = v_reservation.id AND status = 'active';
    ELSE
      SELECT * INTO bal
      FROM public.inventory_balances
      WHERE warehouse_id = v_item.warehouse_id AND variant_id = v_item.variant_id
      FOR UPDATE;

      v_available := CASE
        WHEN NOT FOUND THEN 0
        ELSE bal.on_hand - bal.reserved_quantity - bal.payment_hold_quantity - bal.allocated_quantity
      END;

      IF v_available < v_item.quantity THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
      END IF;

      PERFORM public.apply_inventory_movement(
        v_item.warehouse_id, v_item.variant_id, 'payment_hold',
        0, 0, v_item.quantity, 0,
        'purchase', v_purchase.id, NULL, NULL
      );
    END IF;

    INSERT INTO public.purchase_payment_holds (
      purchase_item_id, reservation_item_id, variant_id, warehouse_id, quantity, status, expires_at
    ) VALUES (
      v_item.id, v_item.reservation_item_id, v_item.variant_id, v_item.warehouse_id,
      v_item.quantity, 'active', v_expires
    );
  END LOOP;

  UPDATE public.purchases
  SET checkout_expires_at = v_expires
  WHERE id = v_purchase.id;

  RETURN jsonb_build_object(
    'purchaseId', v_purchase.id,
    'grossMinor', v_purchase.gross_minor,
    'currencyCode', 'GBP',
    'expiresAt', v_expires,
    'reused', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.release_expired_payment_holds()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase_id uuid;
  v_count integer := 0;
BEGIN
  FOR v_purchase_id IN
    SELECT DISTINCT pi.purchase_id
    FROM public.purchase_payment_holds h
    JOIN public.purchase_items pi ON pi.id = h.purchase_item_id
    WHERE h.status = 'active' AND h.expires_at <= now()
  LOOP
    PERFORM public.release_wholesale_checkout(v_purchase_id, 'expired');
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_wholesale_checkout(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_wholesale_checkout(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_expired_payment_holds() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.release_wholesale_checkout(uuid, text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.start_wholesale_checkout(uuid, uuid) TO service_role;
    GRANT EXECUTE ON FUNCTION public.release_expired_payment_holds() TO service_role;
  END IF;
END $$;
