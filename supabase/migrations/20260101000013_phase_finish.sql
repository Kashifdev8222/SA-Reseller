-- Release reservations after 72 hours, and expose the primary variant on catalog cards.
-- Checkout duration, VAT, and delivery prices stay unset.

CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec record;
  v_release integer;
  v_count integer := 0;
BEGIN
  FOR rec IN
    SELECT ri.id, ri.reservation_id, ri.warehouse_id, ri.variant_id,
           ri.quantity, ri.quantity_converted, ri.quantity_in_checkout
    FROM public.reservation_items ri
    JOIN public.reservations r ON r.id = ri.reservation_id
    WHERE r.expires_at <= now()
      AND ri.status IN ('active', 'in_checkout')
      AND r.status IN ('active', 'in_checkout')
    FOR UPDATE OF ri
  LOOP
    v_release := rec.quantity - rec.quantity_converted - rec.quantity_in_checkout;
    IF v_release > 0 THEN
      PERFORM public.apply_inventory_movement(
        rec.warehouse_id,
        rec.variant_id,
        'reservation_release',
        0, -v_release, 0, 0,
        'reservation',
        rec.reservation_id,
        NULL,
        NULL
      );
      v_count := v_count + 1;
    END IF;

    IF rec.quantity_in_checkout = 0 AND v_release >= 0 THEN
      UPDATE public.reservation_items SET status = 'expired' WHERE id = rec.id;
    ELSIF v_release > 0 AND rec.quantity - v_release > 0 THEN
      UPDATE public.reservation_items
      SET quantity = rec.quantity - v_release
      WHERE id = rec.id;
    END IF;

    UPDATE public.reservations r
    SET status = 'expired'
    WHERE r.id = rec.reservation_id
      AND r.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM public.reservation_items i
        WHERE i.reservation_id = r.id
          AND i.status IN ('active', 'in_checkout')
      );
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;
  END IF;
END $$;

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
  ), 0)::integer AS available_quantity,
  (
    SELECT pi.storage_path
    FROM public.product_images pi
    WHERE pi.product_id = p.id
    ORDER BY pi.is_primary DESC, pi.sort_order, pi.created_at
    LIMIT 1
  ) AS image_path,
  (
    SELECT v2.id
    FROM public.product_variants v2
    WHERE v2.product_id = p.id AND v2.status = 'active'
    ORDER BY v2.created_at
    LIMIT 1
  ) AS primary_variant_id
FROM public.products p
LEFT JOIN public.categories c ON c.id = p.category_id
LEFT JOIN public.brands b ON b.id = p.brand_id
LEFT JOIN public.product_variants v ON v.product_id = p.id AND v.status = 'active'
LEFT JOIN public.inventory_balances bal ON bal.variant_id = v.id
GROUP BY p.id, c.id, c.name, c.slug, b.id, b.name, b.slug;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT ON public.catalog_cards TO service_role;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    BEGIN
      INSERT INTO storage.buckets (id, name, public)
      VALUES ('product-images', 'product-images', true)
      ON CONFLICT (id) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;
END $$;
