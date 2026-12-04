-- Phase 8. A verified full wholesale payment allocates stock only while the checkout hold is active.
-- No payment provider, checkout hold length, VAT rate, or price-entry mode is seeded.

CREATE SEQUENCE public.invoice_number_seq;

CREATE UNIQUE INDEX payments_provider_reference
  ON public.payments (provider_reference)
  WHERE provider_reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.apply_verified_wholesale_payment(
  p_purchase_id uuid,
  p_amount_minor bigint,
  p_provider_reference text,
  p_captured boolean,
  p_actor_profile_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reference text;
  v_purchase public.purchases%ROWTYPE;
  v_existing public.payments%ROWTYPE;
  v_refund_status text;
  v_ready boolean := true;
  v_item record;
  v_hold integer;
  v_product_name text;
  v_invoice_id uuid;
  v_payment_id uuid;
  v_balance bigint;
  v_business text;
  v_contact text;
BEGIN
  v_reference := btrim(coalesce(p_provider_reference, ''));
  IF v_reference = '' OR p_amount_minor IS NULL OR p_amount_minor < 0 OR p_captured IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: The payment is not complete.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_purchase FROM public.purchases WHERE id = p_purchase_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (SELECT 1 FROM public.tax_settings WHERE vat_registered) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: VAT registration is not configured.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_existing
  FROM public.payments
  WHERE provider_reference = v_reference
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.purchase_id IS DISTINCT FROM v_purchase.id THEN
      RAISE EXCEPTION 'CONFLICT: That payment reference is already used.' USING ERRCODE = 'P0001';
    END IF;
    SELECT r.status INTO v_refund_status
    FROM public.refunds r
    WHERE r.payment_id = v_existing.id
    ORDER BY r.created_at
    LIMIT 1;
    RETURN jsonb_build_object(
      'purchaseId', v_purchase.id,
      'allocated', v_purchase.status = 'confirmed',
      'purchaseStatus', v_purchase.status,
      'paymentStatus', v_existing.status,
      'refundStatus', v_refund_status,
      'voided', v_existing.status = 'cancelled',
      'replay', true
    );
  END IF;

  IF v_purchase.status IS DISTINCT FROM 'awaiting_payment' THEN
    RAISE EXCEPTION 'CONFLICT: That purchase can no longer be paid.' USING ERRCODE = 'P0001';
  END IF;

  IF p_amount_minor IS DISTINCT FROM v_purchase.gross_minor THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: The payment must equal the full wholesale total.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1
  FROM public.purchase_payment_holds h
  JOIN public.purchase_items pi ON pi.id = h.purchase_item_id
  WHERE pi.purchase_id = v_purchase.id
  ORDER BY h.id
  FOR UPDATE OF h;

  IF NOT EXISTS (SELECT 1 FROM public.purchase_items WHERE purchase_id = v_purchase.id) THEN
    v_ready := false;
  END IF;

  FOR v_item IN
    SELECT pi.id, pi.variant_id, pi.warehouse_id, pi.quantity, pi.reservation_item_id,
           h.id AS hold_id, h.quantity AS hold_quantity, h.expires_at, h.status AS hold_status
    FROM public.purchase_items pi
    LEFT JOIN public.purchase_payment_holds h
      ON h.purchase_item_id = pi.id AND h.status = 'active'
    WHERE pi.purchase_id = v_purchase.id
    ORDER BY pi.id
  LOOP
    SELECT payment_hold_quantity INTO v_hold
    FROM public.inventory_balances
    WHERE warehouse_id = v_item.warehouse_id AND variant_id = v_item.variant_id
    FOR UPDATE;

    IF v_item.hold_id IS NULL
      OR v_item.hold_status IS DISTINCT FROM 'active'
      OR v_item.expires_at <= now()
      OR v_item.hold_quantity IS DISTINCT FROM v_item.quantity
      OR v_hold IS NULL
      OR v_hold < v_item.quantity THEN
      v_ready := false;
    END IF;
  END LOOP;

  IF NOT v_ready THEN
    INSERT INTO public.payments (
      reseller_profile_id, purchase_id, amount_minor, currency_code, status, provider_code, provider_reference, paid_at
    ) VALUES (
      v_purchase.reseller_profile_id, v_purchase.id, p_amount_minor, 'GBP',
      CASE WHEN p_captured THEN 'paid' ELSE 'cancelled' END,
      NULL, v_reference, CASE WHEN p_captured THEN now() ELSE NULL END
    ) RETURNING id INTO v_payment_id;

    INSERT INTO public.payment_events (payment_id, status, note, actor_profile_id)
    VALUES (
      v_payment_id,
      CASE WHEN p_captured THEN 'paid' ELSE 'cancelled' END,
      CASE
        WHEN p_captured THEN 'Captured after the checkout hold ended. Stock was not allocated.'
        ELSE 'Authorization voided because the checkout hold had ended.'
      END,
      p_actor_profile_id
    );

    IF p_captured THEN
      INSERT INTO public.refunds (payment_id, amount_minor, status, reason, actor_profile_id)
      VALUES (
        v_payment_id, p_amount_minor, 'required',
        'The checkout hold had ended before the payment was verified.',
        p_actor_profile_id
      );
      UPDATE public.purchases
      SET status = 'refund_required'
      WHERE id = v_purchase.id;
      RETURN jsonb_build_object(
        'purchaseId', v_purchase.id,
        'allocated', false,
        'purchaseStatus', 'refund_required',
        'paymentStatus', 'paid',
        'refundStatus', 'required',
        'voided', false,
        'replay', false
      );
    END IF;

    RETURN jsonb_build_object(
      'purchaseId', v_purchase.id,
      'allocated', false,
      'purchaseStatus', 'awaiting_payment',
      'paymentStatus', 'cancelled',
      'refundStatus', NULL,
      'voided', true,
      'replay', false
    );
  END IF;

  FOR v_item IN
    SELECT pi.id, pi.variant_id, pi.warehouse_id, pi.quantity, pi.reservation_item_id,
           pi.wholesale_price_minor, pi.net_amount_minor, pi.vat_amount_minor, pi.gross_amount_minor,
           h.id AS hold_id
    FROM public.purchase_items pi
    JOIN public.purchase_payment_holds h ON h.purchase_item_id = pi.id AND h.status = 'active'
    WHERE pi.purchase_id = v_purchase.id
    ORDER BY pi.id
  LOOP
    PERFORM public.apply_inventory_movement(
      v_item.warehouse_id, v_item.variant_id, 'payment_hold_to_allocation',
      0, 0, -v_item.quantity, v_item.quantity,
      'purchase', v_purchase.id, NULL, p_actor_profile_id
    );

    INSERT INTO public.stock_allocations (
      reseller_profile_id, purchase_item_id, variant_id, warehouse_id, source,
      quantity_allocated, quantity_committed, quantity_fulfilled, quantity_released, status
    ) VALUES (
      v_purchase.reseller_profile_id, v_item.id, v_item.variant_id, v_item.warehouse_id,
      CASE WHEN v_item.reservation_item_id IS NULL THEN 'direct_purchase' ELSE 'reservation_conversion' END,
      v_item.quantity, 0, 0, 0, 'active'
    );

    UPDATE public.purchase_payment_holds
    SET status = 'converted', release_reason = NULL
    WHERE id = v_item.hold_id;
  END LOOP;

  UPDATE public.purchases
  SET status = 'confirmed', confirmed_at = now()
  WHERE id = v_purchase.id;

  INSERT INTO public.payments (
    reseller_profile_id, purchase_id, amount_minor, currency_code, status, provider_code, provider_reference, paid_at
  ) VALUES (
    v_purchase.reseller_profile_id, v_purchase.id, p_amount_minor, 'GBP', 'paid', NULL, v_reference, now()
  ) RETURNING id INTO v_payment_id;

  INSERT INTO public.payment_events (payment_id, status, note, actor_profile_id)
  VALUES (v_payment_id, 'paid', 'Full wholesale payment verified while the checkout hold was active.', p_actor_profile_id);

  SELECT business_name, contact_name INTO v_business, v_contact
  FROM public.reseller_profiles
  WHERE id = v_purchase.reseller_profile_id
  FOR UPDATE;

  INSERT INTO public.invoices (
    reseller_profile_id, number, status, purchase_id, currency_code,
    net_minor, vat_minor, gross_minor, price_entry_mode,
    vat_registered_snapshot, vat_number_snapshot, bill_to_snapshot
  ) VALUES (
    v_purchase.reseller_profile_id,
    'RA-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0'),
    'paid', v_purchase.id, 'GBP',
    v_purchase.net_minor, 0, v_purchase.gross_minor, NULL,
    false, NULL,
    jsonb_build_object('businessName', v_business, 'contactName', v_contact)
  ) RETURNING id INTO v_invoice_id;

  INSERT INTO public.invoice_lines (
    invoice_id, line_type, description, quantity, unit_net_minor, vat_rate_bps, vat_amount_minor, line_gross_minor, reference_type, reference_id
  )
  SELECT
    v_invoice_id, 'product', p.name, pi.quantity, pi.wholesale_price_minor, NULL, 0, pi.gross_amount_minor, 'purchase_item', pi.id
  FROM public.purchase_items pi
  JOIN public.product_variants v ON v.id = pi.variant_id
  JOIN public.products p ON p.id = v.product_id
  WHERE pi.purchase_id = v_purchase.id;

  SELECT COALESCE((
    SELECT balance_after_minor
    FROM public.reseller_transactions
    WHERE reseller_profile_id = v_purchase.reseller_profile_id
    ORDER BY occurred_at DESC, id DESC
    LIMIT 1
  ), 0) INTO v_balance;

  v_balance := v_balance + v_purchase.gross_minor;
  INSERT INTO public.reseller_transactions (
    reseller_profile_id, entry_type, amount_minor, balance_after_minor, currency_code, reference_type, reference_id
  ) VALUES (
    v_purchase.reseller_profile_id, 'invoice', v_purchase.gross_minor, v_balance, 'GBP', 'invoice', v_invoice_id
  );

  v_balance := v_balance - v_purchase.gross_minor;
  INSERT INTO public.reseller_transactions (
    reseller_profile_id, entry_type, amount_minor, balance_after_minor, currency_code, reference_type, reference_id
  ) VALUES (
    v_purchase.reseller_profile_id, 'payment', -v_purchase.gross_minor, v_balance, 'GBP', 'payment', v_payment_id
  );

  RETURN jsonb_build_object(
    'purchaseId', v_purchase.id,
    'allocated', true,
    'purchaseStatus', 'confirmed',
    'paymentStatus', 'paid',
    'refundStatus', NULL,
    'voided', false,
    'replay', false,
    'invoiceId', v_invoice_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_staff_adjustment(
  p_actor_profile_id uuid,
  p_purchase_id uuid,
  p_fulfillment_request_id uuid,
  p_amount_minor bigint,
  p_reason text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reason text;
  v_reseller uuid;
  v_adjustment_id uuid;
  v_invoice_id uuid;
  v_balance bigint;
  v_business text;
  v_contact text;
BEGIN
  v_reason := btrim(coalesce(p_reason, ''));
  IF v_reason = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: A reason is required.' USING ERRCODE = 'P0001';
  END IF;
  IF p_amount_minor IS NULL OR p_amount_minor = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Enter an amount other than zero.' USING ERRCODE = 'P0001';
  END IF;
  IF (p_purchase_id IS NULL) = (p_fulfillment_request_id IS NULL) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Choose a purchase or a fulfillment request.' USING ERRCODE = 'P0001';
  END IF;
  IF p_actor_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_profile_id) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  IF p_purchase_id IS NOT NULL THEN
    SELECT reseller_profile_id INTO v_reseller FROM public.purchases WHERE id = p_purchase_id;
  ELSE
    SELECT reseller_profile_id INTO v_reseller FROM public.fulfillment_requests WHERE id = p_fulfillment_request_id;
  END IF;
  IF v_reseller IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  PERFORM 1 FROM public.reseller_profiles WHERE id = v_reseller FOR UPDATE;

  INSERT INTO public.adjustments (
    reseller_profile_id, purchase_id, fulfillment_request_id, amount_minor, reason, actor_profile_id
  ) VALUES (
    v_reseller, p_purchase_id, p_fulfillment_request_id, p_amount_minor, v_reason, p_actor_profile_id
  ) RETURNING id INTO v_adjustment_id;

  SELECT business_name, contact_name INTO v_business, v_contact
  FROM public.reseller_profiles WHERE id = v_reseller;

  INSERT INTO public.invoices (
    reseller_profile_id, number, status, purchase_id, fulfillment_request_id, currency_code,
    net_minor, vat_minor, gross_minor, price_entry_mode,
    vat_registered_snapshot, vat_number_snapshot, bill_to_snapshot
  ) VALUES (
    v_reseller,
    'RA-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0'),
    'issued', p_purchase_id, p_fulfillment_request_id, 'GBP',
    p_amount_minor, 0, p_amount_minor, NULL,
    false, NULL,
    jsonb_build_object('businessName', v_business, 'contactName', v_contact)
  ) RETURNING id INTO v_invoice_id;

  INSERT INTO public.invoice_lines (
    invoice_id, line_type, description, quantity, unit_net_minor, vat_rate_bps, vat_amount_minor, line_gross_minor, reference_type, reference_id
  ) VALUES (
    v_invoice_id, 'adjustment', v_reason, NULL, p_amount_minor, NULL, 0, p_amount_minor, 'adjustment', v_adjustment_id
  );

  SELECT COALESCE((
    SELECT balance_after_minor
    FROM public.reseller_transactions
    WHERE reseller_profile_id = v_reseller
    ORDER BY occurred_at DESC, id DESC
    LIMIT 1
  ), 0) + p_amount_minor INTO v_balance;

  INSERT INTO public.reseller_transactions (
    reseller_profile_id, entry_type, amount_minor, balance_after_minor, currency_code, reference_type, reference_id
  ) VALUES (
    v_reseller, 'adjustment', p_amount_minor, v_balance, 'GBP', 'adjustment', v_adjustment_id
  );

  RETURN jsonb_build_object(
    'id', v_adjustment_id,
    'invoiceId', v_invoice_id,
    'amountMinor', p_amount_minor,
    'balanceAfterMinor', v_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.apply_verified_wholesale_payment(uuid, bigint, text, boolean, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_staff_adjustment(uuid, uuid, uuid, bigint, text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.apply_verified_wholesale_payment(uuid, bigint, text, boolean, uuid) TO service_role;
    GRANT EXECUTE ON FUNCTION public.record_staff_adjustment(uuid, uuid, uuid, bigint, text) TO service_role;
  END IF;
END $$;
