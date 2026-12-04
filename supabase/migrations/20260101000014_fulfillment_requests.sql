-- Phase 6. Quote a delivery charge and create a fulfillment request from paid allocations.
-- No delivery price, VAT rate, or checkout hold is seeded.

CREATE OR REPLACE FUNCTION public.quote_delivery(
  p_shipping_method_id uuid,
  p_country_code text,
  p_postal_code text,
  p_lines jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_country text;
  v_postal text;
  v_input_count integer;
  v_joined_count integer;
  v_qty integer;
  v_weight integer;
  v_line_rows jsonb;
  v_currency text;
  v_symbol text;
  v_price_mode text;
  v_vat boolean;
  v_rule_id uuid;
  v_calc text;
  v_amount bigint;
  v_description text;
  v_net bigint;
BEGIN
  IF jsonb_typeof(p_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lines) < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Add at least one line.' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_lines) AS l(variant_id uuid, warehouse_id uuid, quantity integer)
    WHERE l.variant_id IS NULL OR l.warehouse_id IS NULL OR l.quantity IS NULL OR l.quantity < 1
  ) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Each line needs a product, a warehouse, and a quantity.' USING ERRCODE = 'P0001';
  END IF;

  v_country := upper(btrim(coalesce(p_country_code, '')));
  v_postal := btrim(coalesce(p_postal_code, ''));
  IF length(v_country) <> 2 OR v_postal = '' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Enter the country and postal code.' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.shipping_methods WHERE id = p_shipping_method_id AND is_active
  ) THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: No delivery method is available.' USING ERRCODE = 'P0001';
  END IF;

  SELECT currency_code, currency_symbol, price_entry_mode, vat_registered
    INTO v_currency, v_symbol, v_price_mode, v_vat
  FROM public.tax_settings
  LIMIT 1;

  IF NOT FOUND OR v_vat OR v_currency IS DISTINCT FROM 'GBP' THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: VAT registration is not configured.' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_input_count
  FROM jsonb_to_recordset(p_lines) AS l(variant_id uuid, warehouse_id uuid, quantity integer);

  SELECT
    count(*),
    COALESCE(SUM(l.quantity), 0),
    CASE
      WHEN BOOL_OR(v.weight_grams IS NULL) THEN NULL
      ELSE COALESCE(SUM(v.weight_grams * l.quantity), 0)
    END,
    jsonb_agg(jsonb_build_object(
      'variant_id', v.id,
      'warehouse_id', w.id,
      'product_id', p.id,
      'category_id', p.category_id,
      'quantity', l.quantity
    ))
    INTO v_joined_count, v_qty, v_weight, v_line_rows
  FROM jsonb_to_recordset(p_lines) AS l(variant_id uuid, warehouse_id uuid, quantity integer)
  JOIN public.product_variants v ON v.id = l.variant_id
  JOIN public.products p ON p.id = v.product_id
  JOIN public.warehouses w ON w.id = l.warehouse_id AND w.is_active;

  IF v_joined_count IS DISTINCT FROM v_input_count THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  SELECT r.id, r.calculation, r.amount_minor, d.name
    INTO v_rule_id, v_calc, v_amount, v_description
  FROM public.charge_rules r
  JOIN public.charge_definitions d ON d.id = r.charge_definition_id
  WHERE d.charge_type = 'delivery'
    AND d.is_active
    AND d.currency_code = 'GBP'
    AND (r.effective_from IS NULL OR r.effective_from <= now())
    AND (r.effective_to IS NULL OR r.effective_to > now())
    AND (r.shipping_method_id IS NULL OR r.shipping_method_id = p_shipping_method_id)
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
        SELECT 1
        FROM jsonb_to_recordset(v_line_rows) AS line(variant_id uuid, warehouse_id uuid, product_id uuid, category_id uuid, quantity integer)
        WHERE line.variant_id IS DISTINCT FROM r.variant_id
      )
    )
    AND (
      r.product_id IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(v_line_rows) AS line(variant_id uuid, warehouse_id uuid, product_id uuid, category_id uuid, quantity integer)
        WHERE line.product_id IS DISTINCT FROM r.product_id
      )
    )
    AND (
      r.category_id IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(v_line_rows) AS line(variant_id uuid, warehouse_id uuid, product_id uuid, category_id uuid, quantity integer)
        WHERE line.category_id IS DISTINCT FROM r.category_id
      )
    )
    AND (
      r.warehouse_id IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(v_line_rows) AS line(variant_id uuid, warehouse_id uuid, product_id uuid, category_id uuid, quantity integer)
        WHERE line.warehouse_id IS DISTINCT FROM r.warehouse_id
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
    RAISE EXCEPTION 'NOT_CONFIGURED: No delivery rule matches this request.' USING ERRCODE = 'P0001';
  END IF;

  v_net := CASE v_calc
    WHEN 'flat' THEN v_amount
    WHEN 'per_unit' THEN v_amount * v_qty
    WHEN 'per_kg' THEN (v_amount * CEIL(v_weight::numeric / 1000))::bigint
    ELSE NULL
  END;

  IF v_net IS NULL THEN
    RAISE EXCEPTION 'NOT_CONFIGURED: No delivery rule matches this request.' USING ERRCODE = 'P0001';
  END IF;

  RETURN jsonb_build_object(
    'currencyCode', v_currency,
    'currencySymbol', v_symbol,
    'priceEntryMode', v_price_mode,
    'vatRegistered', false,
    'shippingMethodId', p_shipping_method_id,
    'lines', jsonb_build_array(jsonb_build_object(
      'type', 'delivery',
      'description', v_description,
      'chargeRuleId', v_rule_id,
      'netMinor', v_net,
      'vatMinor', 0,
      'grossMinor', v_net
    )),
    'netTotalMinor', v_net,
    'vatTotalMinor', 0,
    'grossTotalMinor', v_net,
    'missingRules', '[]'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_fulfillment_request(
  p_reseller_profile_id uuid,
  p_actor_profile_id uuid,
  p_order_reference text,
  p_destination_type text,
  p_reseller_address_id uuid,
  p_shipping_method_id uuid,
  p_special_instructions text,
  p_recipient jsonb,
  p_items jsonb,
  p_seen_gross_minor bigint
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reference text;
  v_item record;
  v_alloc public.stock_allocations%ROWTYPE;
  v_address public.reseller_addresses%ROWTYPE;
  v_purchase_status text;
  v_product_name text;
  v_sku text;
  v_variant_name text;
  v_price bigint;
  v_remaining integer;
  v_seen integer := 0;
  v_prepared jsonb := '[]'::jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_brand_name text;
  v_brand_details text;
  v_logo text;
  v_name text;
  v_phone text;
  v_phone_alt text;
  v_line1 text;
  v_line2 text;
  v_city text;
  v_region text;
  v_postal text;
  v_country text;
  v_delivery_note text;
  v_packaging text;
  v_quote jsonb;
  v_rule_id uuid;
  v_net bigint;
  v_gross bigint;
  v_description text;
  v_timing text;
  v_request_id uuid;
  v_prepared_item jsonb;
  v_recipient jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.reseller_profiles
    WHERE id = p_reseller_profile_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
  END IF;

  v_reference := btrim(coalesce(p_order_reference, ''));
  IF v_reference = '' OR p_destination_type NOT IN ('end_customer', 'reseller_address') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Enter the order reference and destination.' USING ERRCODE = 'P0001';
  END IF;

  IF p_seen_gross_minor IS NULL OR p_seen_gross_minor < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Review the delivery charge before confirming.' USING ERRCODE = 'P0001';
  END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Choose paid stock to send.' USING ERRCODE = 'P0001';
  END IF;

  IF (
    SELECT count(*) FROM jsonb_array_elements(p_items)
  ) IS DISTINCT FROM (
    SELECT count(DISTINCT value->>'allocation_id') FROM jsonb_array_elements(p_items)
  ) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Each allocation can be sent once on a request.' USING ERRCODE = 'P0001';
  END IF;

  FOR v_item IN
    SELECT
      (value->>'allocation_id')::uuid AS allocation_id,
      (value->>'quantity')::integer AS quantity
    FROM jsonb_array_elements(p_items)
    ORDER BY 1
  LOOP
    v_seen := v_seen + 1;

    SELECT * INTO v_alloc
    FROM public.stock_allocations
    WHERE id = v_item.allocation_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    IF v_alloc.reseller_profile_id IS DISTINCT FROM p_reseller_profile_id THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0001';
    END IF;

    IF v_alloc.status NOT IN ('active', 'partially_fulfilled') THEN
      RAISE EXCEPTION 'CONFLICT: That allocation can no longer be sent.' USING ERRCODE = 'P0001';
    END IF;

    SELECT pu.status INTO v_purchase_status
    FROM public.purchase_items pi
    JOIN public.purchases pu ON pu.id = pi.purchase_id
    WHERE pi.id = v_alloc.purchase_item_id;

    IF v_purchase_status IS DISTINCT FROM 'confirmed' THEN
      RAISE EXCEPTION 'CONFLICT: That purchase is not paid, so the stock cannot be sent.' USING ERRCODE = 'P0001';
    END IF;

    IF v_item.quantity IS NULL OR v_item.quantity < 1 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Each line needs a quantity.' USING ERRCODE = 'P0001';
    END IF;

    v_remaining := v_alloc.quantity_allocated
      - v_alloc.quantity_committed
      - v_alloc.quantity_fulfilled
      - v_alloc.quantity_released;

    IF v_item.quantity > v_remaining THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001';
    END IF;

    IF v_item.quantity <> v_remaining THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Request the whole remaining allocation. Partial fulfillment is not open.' USING ERRCODE = 'P0001';
    END IF;

    SELECT p.name, v.sku, v.name, pi.wholesale_price_minor
      INTO v_product_name, v_sku, v_variant_name, v_price
    FROM public.product_variants v
    JOIN public.products p ON p.id = v.product_id
    JOIN public.purchase_items pi ON pi.id = v_alloc.purchase_item_id
    WHERE v.id = v_alloc.variant_id;

    v_prepared := v_prepared || jsonb_build_array(jsonb_build_object(
      'allocation_id', v_alloc.id,
      'variant_id', v_alloc.variant_id,
      'quantity', v_item.quantity,
      'product_name', v_product_name,
      'sku', v_sku,
      'variant_name', v_variant_name,
      'wholesale_net_minor', v_price * v_item.quantity,
      'vat_amount_minor', 0,
      'wholesale_gross_minor', v_price * v_item.quantity
    ));
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_alloc.variant_id,
      'warehouse_id', v_alloc.warehouse_id,
      'quantity', v_item.quantity
    ));
  END LOOP;

  IF v_seen < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Choose paid stock to send.' USING ERRCODE = 'P0001';
  END IF;

  IF p_destination_type = 'reseller_address' THEN
    SELECT * INTO v_address
    FROM public.reseller_addresses
    WHERE id = p_reseller_address_id
      AND reseller_profile_id = p_reseller_profile_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0001';
    END IF;

    v_name := v_address.recipient_name;
    v_phone := v_address.phone;
    v_phone_alt := NULL;
    v_line1 := v_address.line1;
    v_line2 := v_address.line2;
    v_city := v_address.city;
    v_region := v_address.region;
    v_postal := v_address.postal_code;
    v_country := upper(v_address.country_code);
    v_delivery_note := NULLIF(btrim(coalesce(p_recipient->>'delivery_instructions', '')), '');
    v_packaging := 'operational';
    v_brand_name := NULL;
    v_brand_details := NULL;
    v_logo := NULL;
  ELSE
    IF p_reseller_address_id IS NOT NULL THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: A customer delivery has no reseller address.' USING ERRCODE = 'P0001';
    END IF;

    v_name := btrim(coalesce(p_recipient->>'recipient_name', ''));
    v_line1 := btrim(coalesce(p_recipient->>'line1', ''));
    v_city := btrim(coalesce(p_recipient->>'city', ''));
    v_postal := btrim(coalesce(p_recipient->>'postal_code', ''));
    v_country := upper(btrim(coalesce(p_recipient->>'country_code', 'GB')));
    IF v_name = '' OR v_line1 = '' OR v_city = '' OR v_postal = '' OR length(v_country) <> 2 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Enter the recipient.' USING ERRCODE = 'P0001';
    END IF;

    v_phone := NULLIF(btrim(coalesce(p_recipient->>'phone', '')), '');
    v_phone_alt := NULLIF(btrim(coalesce(p_recipient->>'phone_alt', '')), '');
    v_line2 := NULLIF(btrim(coalesce(p_recipient->>'line2', '')), '');
    v_region := NULLIF(btrim(coalesce(p_recipient->>'region', '')), '');
    v_delivery_note := NULLIF(btrim(coalesce(p_recipient->>'delivery_instructions', '')), '');
    v_packaging := 'reseller_branded';

    SELECT brand_name, branding_details, logo_storage_path
      INTO v_brand_name, v_brand_details, v_logo
    FROM public.reseller_profiles
    WHERE id = p_reseller_profile_id;
  END IF;

  v_quote := public.quote_delivery(p_shipping_method_id, v_country, v_postal, v_lines);
  v_net := (v_quote->>'netTotalMinor')::bigint;
  v_gross := (v_quote->>'grossTotalMinor')::bigint;
  v_rule_id := (v_quote->'lines'->0->>'chargeRuleId')::uuid;
  v_description := coalesce(v_quote->'lines'->0->>'description', 'Delivery');

  IF v_gross IS DISTINCT FROM p_seen_gross_minor THEN
    RAISE EXCEPTION 'CONFLICT: The delivery charge changed. Review it and confirm again.' USING ERRCODE = 'P0001';
  END IF;

  SELECT CASE
    WHEN jsonb_typeof(value) = 'string' THEN value #>> '{}'
    ELSE NULL
  END
    INTO v_timing
  FROM public.platform_settings
  WHERE key = 'delivery_collection_timing';

  INSERT INTO public.fulfillment_requests (
    reseller_profile_id,
    reseller_order_reference,
    destination_type,
    reseller_address_id,
    packaging_mode,
    brand_name_snapshot,
    branding_details_snapshot,
    logo_storage_path_snapshot,
    special_instructions,
    status,
    currency_code,
    delivery_net_minor,
    adjustment_net_minor,
    delivery_collection_timing,
    delivery_payment_status,
    vat_minor,
    grand_gross_minor,
    submitted_at
  ) VALUES (
    p_reseller_profile_id,
    v_reference,
    p_destination_type,
    CASE WHEN p_destination_type = 'reseller_address' THEN p_reseller_address_id ELSE NULL END,
    v_packaging,
    v_brand_name,
    v_brand_details,
    v_logo,
    NULLIF(btrim(coalesce(p_special_instructions, '')), ''),
    'pending',
    'GBP',
    v_net,
    0,
    v_timing,
    'quoted_unpaid',
    0,
    v_gross,
    now()
  ) RETURNING id INTO v_request_id;

  FOR v_prepared_item IN
    SELECT value FROM jsonb_array_elements(v_prepared)
  LOOP
    INSERT INTO public.fulfillment_items (
      fulfillment_request_id,
      stock_allocation_id,
      variant_id,
      quantity,
      product_name_snapshot,
      sku_snapshot,
      variant_name_snapshot,
      wholesale_net_minor,
      vat_amount_minor,
      wholesale_gross_minor
    ) VALUES (
      v_request_id,
      (v_prepared_item->>'allocation_id')::uuid,
      (v_prepared_item->>'variant_id')::uuid,
      (v_prepared_item->>'quantity')::integer,
      v_prepared_item->>'product_name',
      v_prepared_item->>'sku',
      v_prepared_item->>'variant_name',
      (v_prepared_item->>'wholesale_net_minor')::bigint,
      0,
      (v_prepared_item->>'wholesale_gross_minor')::bigint
    );

    UPDATE public.stock_allocations
    SET quantity_committed = quantity_committed + (v_prepared_item->>'quantity')::integer
    WHERE id = (v_prepared_item->>'allocation_id')::uuid;
  END LOOP;

  INSERT INTO public.fulfillment_recipients (
    fulfillment_request_id,
    recipient_name,
    phone,
    phone_alt,
    line1,
    line2,
    city,
    region,
    postal_code,
    country_code,
    delivery_instructions
  ) VALUES (
    v_request_id,
    v_name,
    v_phone,
    v_phone_alt,
    v_line1,
    v_line2,
    v_city,
    v_region,
    v_postal,
    v_country,
    v_delivery_note
  );

  INSERT INTO public.fulfillment_charges (
    fulfillment_request_id,
    charge_type,
    charge_status,
    charge_rule_id,
    description,
    net_amount_minor,
    vat_rate_bps,
    vat_amount_minor,
    gross_amount_minor,
    snapshot
  ) VALUES (
    v_request_id,
    'delivery',
    'quoted',
    v_rule_id,
    v_description,
    v_net,
    NULL,
    0,
    v_gross,
    jsonb_build_object(
      'chargeRuleId', v_rule_id,
      'description', v_description,
      'priceEntryMode', v_quote->'priceEntryMode',
      'vatRegistered', false,
      'netMinor', v_net,
      'vatMinor', 0,
      'grossMinor', v_gross
    )
  );

  INSERT INTO public.fulfillment_status_events (
    fulfillment_request_id, from_status, to_status, actor_profile_id, note
  ) VALUES (
    v_request_id, NULL, 'pending', p_actor_profile_id, 'Request submitted'
  );

  SELECT jsonb_build_object(
    'recipientName', recipient_name,
    'phone', phone,
    'phoneAlt', phone_alt,
    'line1', line1,
    'line2', line2,
    'city', city,
    'region', region,
    'postalCode', postal_code,
    'countryCode', country_code,
    'deliveryInstructions', delivery_instructions
  ) INTO v_recipient
  FROM public.fulfillment_recipients
  WHERE fulfillment_request_id = v_request_id;

  RETURN jsonb_build_object(
    'id', v_request_id,
    'status', 'pending',
    'resellerOrderReference', v_reference,
    'destinationType', p_destination_type,
    'packagingMode', v_packaging,
    'delivery', jsonb_build_object(
      'netMinor', v_net,
      'vatMinor', 0,
      'grossMinor', v_gross,
      'currencyCode', 'GBP',
      'paymentStatus', 'quoted_unpaid',
      'collectionTiming', v_timing,
      'description', v_description
    ),
    'recipient', v_recipient
  );
END;
$$;

REVOKE ALL ON FUNCTION public.quote_delivery(uuid, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_fulfillment_request(uuid, uuid, text, text, uuid, uuid, text, jsonb, jsonb, bigint) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.quote_delivery(uuid, text, text, jsonb) TO service_role;
    GRANT EXECUTE ON FUNCTION public.create_fulfillment_request(uuid, uuid, text, text, uuid, uuid, text, jsonb, jsonb, bigint) TO service_role;
  END IF;
END $$;
