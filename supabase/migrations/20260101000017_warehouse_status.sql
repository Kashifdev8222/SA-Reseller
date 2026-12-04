-- Phase 9. Warehouse status steps, dispatch stock movement, and failed-delivery charging.
-- Cancellation stays closed. Returned does not restock and does not refund the wholesale payment.

CREATE OR REPLACE FUNCTION public.transition_fulfillment(
  p_request_id uuid,
  p_actor_profile_id uuid,
  p_to_status text,
  p_note text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request public.fulfillment_requests%ROWTYPE;
  v_item record;
  v_allowed text[];
  v_note text;
  v_shipment uuid;
  v_shipment_status text;
  v_country text;
  v_postal text;
  v_method uuid;
  v_qty integer;
  v_weight integer;
  v_rule_id uuid;
  v_calc text;
  v_amount bigint;
  v_description text;
  v_net bigint;
  v_business text;
  v_contact text;
  v_invoice_id uuid;
  v_balance bigint;
  v_charged boolean := false;
BEGIN
  v_note := btrim(coalesce(p_note, ''));
  IF v_note = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: A note is required.' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_profile_id) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  IF p_to_status = 'cancelled' THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: Cancellation is not open yet.' USING ERRCODE = 'P0001';
  END IF;

  IF p_to_status = 'awaiting_payment' THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: Delivery collection timing has not been chosen.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_request
  FROM public.fulfillment_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  v_allowed := CASE v_request.status
    WHEN 'pending' THEN ARRAY['confirmed']
    WHEN 'confirmed' THEN ARRAY['ready_for_picking']
    WHEN 'ready_for_picking' THEN ARRAY['picking']
    WHEN 'picking' THEN ARRAY['picked']
    WHEN 'picked' THEN ARRAY['packing']
    WHEN 'packing' THEN ARRAY['packed']
    WHEN 'packed' THEN ARRAY['ready_for_dispatch']
    WHEN 'ready_for_dispatch' THEN ARRAY['dispatched']
    WHEN 'dispatched' THEN ARRAY['in_transit', 'failed_delivery']
    WHEN 'in_transit' THEN ARRAY['delivered', 'failed_delivery']
    WHEN 'delivered' THEN ARRAY['returned']
    WHEN 'failed_delivery' THEN ARRAY['returned']
    ELSE ARRAY[]::text[]
  END;

  IF NOT (p_to_status = ANY (v_allowed)) THEN
    RAISE EXCEPTION 'INVALID_STATUS: That status change is not allowed.' USING ERRCODE = 'P0001';
  END IF;

  IF p_to_status = 'dispatched' THEN
    FOR v_item IN
      SELECT fi.quantity, fi.stock_allocation_id, a.variant_id, a.warehouse_id, a.quantity_committed
      FROM public.fulfillment_items fi
      JOIN public.stock_allocations a ON a.id = fi.stock_allocation_id
      WHERE fi.fulfillment_request_id = v_request.id
      ORDER BY a.id
      FOR UPDATE OF a
    LOOP
      IF v_item.quantity_committed < v_item.quantity THEN
        RAISE EXCEPTION 'CONFLICT: That allocation is no longer committed to this request.' USING ERRCODE = 'P0001';
      END IF;

      PERFORM public.apply_inventory_movement(
        v_item.warehouse_id, v_item.variant_id, 'dispatch',
        -v_item.quantity, 0, 0, -v_item.quantity,
        'fulfillment_request', v_request.id, v_note, p_actor_profile_id
      );

      UPDATE public.stock_allocations
      SET quantity_committed = quantity_committed - v_item.quantity,
          quantity_fulfilled = quantity_fulfilled + v_item.quantity,
          status = CASE
            WHEN quantity_fulfilled + v_item.quantity >= quantity_allocated THEN 'fulfilled'
            ELSE 'partially_fulfilled'
          END
      WHERE id = v_item.stock_allocation_id;
    END LOOP;
  END IF;

  IF p_to_status = 'failed_delivery' THEN
    IF EXISTS (SELECT 1 FROM public.tax_settings WHERE vat_registered) THEN
      RAISE EXCEPTION 'NOT_CONFIGURED: VAT registration is not configured.' USING ERRCODE = 'P0001';
    END IF;

    SELECT upper(country_code), postal_code
      INTO v_country, v_postal
    FROM public.fulfillment_recipients
    WHERE fulfillment_request_id = v_request.id;

    SELECT shipping_method_id INTO v_method
    FROM public.shipments
    WHERE fulfillment_request_id = v_request.id
    ORDER BY created_at DESC
    LIMIT 1;

    SELECT COALESCE(SUM(fi.quantity), 0),
      CASE
        WHEN BOOL_OR(v.weight_grams IS NULL) THEN NULL
        ELSE COALESCE(SUM(v.weight_grams * fi.quantity), 0)
      END
      INTO v_qty, v_weight
    FROM public.fulfillment_items fi
    JOIN public.product_variants v ON v.id = fi.variant_id
    WHERE fi.fulfillment_request_id = v_request.id;

    SELECT r.id, r.calculation, r.amount_minor, d.name
      INTO v_rule_id, v_calc, v_amount, v_description
    FROM public.charge_rules r
    JOIN public.charge_definitions d ON d.id = r.charge_definition_id
    WHERE d.charge_type = 'failed_delivery'
      AND d.is_active
      AND d.currency_code = 'GBP'
      AND (r.effective_from IS NULL OR r.effective_from <= now())
      AND (r.effective_to IS NULL OR r.effective_to > now())
      AND (r.shipping_method_id IS NULL OR r.shipping_method_id = v_method)
      AND (r.calculation <> 'per_kg' OR v_weight IS NOT NULL)
      AND (r.min_quantity IS NULL OR v_qty >= r.min_quantity)
      AND (r.max_quantity IS NULL OR v_qty <= r.max_quantity)
      AND (
        (r.min_weight_grams IS NULL AND r.max_weight_grams IS NULL)
        OR (
          v_weight IS NOT NULL
          AND (r.min_weight_grams IS NULL OR v_weight >= r.min_weight_grams)
          AND (r.max_weight_grams IS NULL OR v_weight <= r.max_weight_grams)
        )
      )
      AND (
        r.variant_id IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.fulfillment_items fi
          WHERE fi.fulfillment_request_id = v_request.id AND fi.variant_id IS DISTINCT FROM r.variant_id
        )
      )
      AND (
        r.product_id IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM public.fulfillment_items fi
          JOIN public.product_variants v ON v.id = fi.variant_id
          WHERE fi.fulfillment_request_id = v_request.id AND v.product_id IS DISTINCT FROM r.product_id
        )
      )
      AND (
        r.category_id IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM public.fulfillment_items fi
          JOIN public.product_variants v ON v.id = fi.variant_id
          JOIN public.products p ON p.id = v.product_id
          WHERE fi.fulfillment_request_id = v_request.id AND p.category_id IS DISTINCT FROM r.category_id
        )
      )
      AND (
        r.warehouse_id IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM public.fulfillment_items fi
          JOIN public.stock_allocations a ON a.id = fi.stock_allocation_id
          WHERE fi.fulfillment_request_id = v_request.id AND a.warehouse_id IS DISTINCT FROM r.warehouse_id
        )
      )
      AND (
        r.shipping_zone_id IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.shipping_zone_regions z
          WHERE z.shipping_zone_id = r.shipping_zone_id
            AND upper(z.country_code) = v_country
            AND (
              z.postal_pattern IS NULL
              OR btrim(z.postal_pattern) = ''
              OR upper(replace(v_postal, ' ', '')) LIKE upper(replace(
                CASE
                  WHEN position('%' IN z.postal_pattern) > 0 THEN z.postal_pattern
                  ELSE z.postal_pattern || '%'
                END,
                ' ',
                ''
              ))
            )
        )
      )
    ORDER BY r.priority DESC, r.created_at DESC
    LIMIT 1;

    IF v_rule_id IS NULL THEN
      INSERT INTO public.fulfillment_charges (
        fulfillment_request_id, charge_type, charge_status, description, snapshot
      ) VALUES (
        v_request.id, 'failed_delivery', 'not_configured', '',
        jsonb_build_object('matched', false, 'reason', v_note)
      );
    ELSE
      v_net := CASE v_calc
        WHEN 'flat' THEN v_amount
        WHEN 'per_unit' THEN v_amount * v_qty
        WHEN 'per_kg' THEN (v_amount * CEIL(v_weight::numeric / 1000))::bigint
        ELSE NULL
      END;

      IF v_net IS NULL THEN
        INSERT INTO public.fulfillment_charges (
          fulfillment_request_id, charge_type, charge_status, description, snapshot
        ) VALUES (
          v_request.id, 'failed_delivery', 'not_configured', '',
          jsonb_build_object('matched', false, 'reason', v_note)
        );
      ELSE
        v_charged := true;
        INSERT INTO public.fulfillment_charges (
          fulfillment_request_id, charge_type, charge_status, charge_rule_id, description,
          net_amount_minor, vat_rate_bps, vat_amount_minor, gross_amount_minor, snapshot
        ) VALUES (
          v_request.id, 'failed_delivery', 'charged', v_rule_id, v_description,
          v_net, NULL, 0, v_net,
          jsonb_build_object('chargeRuleId', v_rule_id, 'netMinor', v_net, 'vatMinor', 0, 'grossMinor', v_net, 'reason', v_note)
        );

        IF v_net > 0 THEN
          SELECT business_name, contact_name INTO v_business, v_contact
          FROM public.reseller_profiles
          WHERE id = v_request.reseller_profile_id;

          INSERT INTO public.invoices (
            reseller_profile_id, number, status, fulfillment_request_id, currency_code,
            net_minor, vat_minor, gross_minor, price_entry_mode,
            vat_registered_snapshot, vat_number_snapshot, bill_to_snapshot
          ) VALUES (
            v_request.reseller_profile_id,
            'RA-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0'),
            'issued', v_request.id, 'GBP',
            v_net, 0, v_net, NULL,
            false, NULL,
            jsonb_build_object('businessName', v_business, 'contactName', v_contact)
          ) RETURNING id INTO v_invoice_id;

          INSERT INTO public.invoice_lines (
            invoice_id, line_type, description, quantity, unit_net_minor, vat_rate_bps, vat_amount_minor, line_gross_minor, reference_type, reference_id
          ) VALUES (
            v_invoice_id, 'failed_delivery', v_description, 1, v_net, NULL, 0, v_net, 'fulfillment_request', v_request.id
          );

          SELECT COALESCE((
            SELECT balance_after_minor
            FROM public.reseller_transactions
            WHERE reseller_profile_id = v_request.reseller_profile_id
            ORDER BY occurred_at DESC, id DESC
            LIMIT 1
          ), 0) INTO v_balance;

          v_balance := v_balance + v_net;
          INSERT INTO public.reseller_transactions (
            reseller_profile_id, entry_type, amount_minor, balance_after_minor, currency_code, reference_type, reference_id
          ) VALUES (
            v_request.reseller_profile_id, 'invoice', v_net, v_balance, 'GBP', 'invoice', v_invoice_id
          );
        END IF;
      END IF;
    END IF;
  END IF;

  UPDATE public.fulfillment_requests
  SET status = p_to_status,
      confirmed_at = CASE WHEN p_to_status = 'confirmed' THEN now() ELSE confirmed_at END
  WHERE id = v_request.id;

  INSERT INTO public.fulfillment_status_events (
    fulfillment_request_id, from_status, to_status, actor_profile_id, note
  ) VALUES (
    v_request.id, v_request.status, p_to_status, p_actor_profile_id, v_note
  );

  v_shipment_status := CASE p_to_status
    WHEN 'dispatched' THEN 'dispatched'
    WHEN 'in_transit' THEN 'in_transit'
    WHEN 'delivered' THEN 'delivered'
    WHEN 'failed_delivery' THEN 'failed'
    WHEN 'returned' THEN 'returned'
    ELSE NULL
  END;

  IF v_shipment_status IS NOT NULL THEN
    SELECT id INTO v_shipment
    FROM public.shipments
    WHERE fulfillment_request_id = v_request.id
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF v_shipment IS NULL THEN
      INSERT INTO public.shipments (
        fulfillment_request_id, status, dispatched_at, delivered_at, failure_reason
      ) VALUES (
        v_request.id,
        v_shipment_status,
        CASE WHEN p_to_status = 'dispatched' THEN now() ELSE NULL END,
        CASE WHEN p_to_status = 'delivered' THEN now() ELSE NULL END,
        CASE WHEN p_to_status = 'failed_delivery' THEN v_note ELSE NULL END
      );
    ELSE
      UPDATE public.shipments
      SET status = v_shipment_status,
          dispatched_at = CASE WHEN p_to_status = 'dispatched' THEN COALESCE(dispatched_at, now()) ELSE dispatched_at END,
          delivered_at = CASE WHEN p_to_status = 'delivered' THEN now() ELSE delivered_at END,
          failure_reason = CASE WHEN p_to_status = 'failed_delivery' THEN v_note ELSE failure_reason END
      WHERE id = v_shipment;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'id', v_request.id,
    'fromStatus', v_request.status,
    'status', p_to_status,
    'failedDeliveryCharged', v_charged,
    'deliveryPaymentStatus', v_request.delivery_payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transition_fulfillment(uuid, uuid, text, text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.transition_fulfillment(uuid, uuid, text, text) TO service_role;
  END IF;
END $$;
