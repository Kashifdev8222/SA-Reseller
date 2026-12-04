-- Phase 10. In-app notices and activity rows. Email and SMS stay off while BD-17 is open.

CREATE OR REPLACE FUNCTION public.fulfillment_ids_for_warehouses(p_warehouse_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(DISTINCT fi.fulfillment_request_id), '[]'::jsonb)
  FROM public.fulfillment_items fi
  JOIN public.stock_allocations a ON a.id = fi.stock_allocation_id
  WHERE a.warehouse_id = ANY (COALESCE(p_warehouse_ids, ARRAY[]::uuid[]));
$$;

CREATE OR REPLACE FUNCTION public.notify_reseller(
  p_reseller_profile_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_reference_type text,
  p_reference_id uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile uuid;
BEGIN
  SELECT profile_id INTO v_profile
  FROM public.reseller_profiles
  WHERE id = p_reseller_profile_id;

  IF v_profile IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notifications
    WHERE profile_id = v_profile
      AND type = p_type
      AND reference_id IS NOT DISTINCT FROM p_reference_id
      AND created_at > now() - interval '1 minute'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (profile_id, type, title, body, reference_type, reference_id)
  VALUES (v_profile, p_type, p_title, p_body, p_reference_type, p_reference_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.notice_on_reservation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'expired' THEN
    PERFORM public.notify_reseller(
      NEW.reseller_profile_id,
      'reservation_expired',
      'Reservation ended',
      'The 72 hours ended. Stock still reserved was released. Stock already in checkout was left in checkout.',
      'reservation',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notice_on_purchase()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.notify_reseller(
      NEW.reseller_profile_id,
      'purchase_status',
      'Purchase ' || replace(NEW.status, '_', ' '),
      'The purchase status is now ' || replace(NEW.status, '_', ' ') || '.',
      'purchase',
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notice_on_payment_hold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase uuid;
  v_reseller uuid;
BEGIN
  SELECT pi.purchase_id, p.reseller_profile_id
    INTO v_purchase, v_reseller
  FROM public.purchase_items pi
  JOIN public.purchases p ON p.id = pi.purchase_id
  WHERE pi.id = NEW.purchase_item_id;

  IF v_purchase IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notifications n
    JOIN public.reseller_profiles r ON r.profile_id = n.profile_id
    WHERE r.id = v_reseller
      AND n.type = 'payment_requested'
      AND n.reference_id = v_purchase
  ) THEN
    RETURN NEW;
  END IF;

  PERFORM public.notify_reseller(
    v_reseller,
    'payment_requested',
    'Payment requested',
    'The full wholesale amount is ready to pay. The stock stays held until the checkout time ends.',
    'purchase',
    v_purchase
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notice_on_fulfillment_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reseller uuid;
  v_kind text;
BEGIN
  SELECT reseller_profile_id INTO v_reseller
  FROM public.fulfillment_requests
  WHERE id = NEW.fulfillment_request_id;

  v_kind := CASE
    WHEN NEW.to_status IN ('delivered', 'failed_delivery', 'returned') THEN 'delivery_outcome'
    ELSE 'fulfillment_status'
  END;

  PERFORM public.notify_reseller(
    v_reseller,
    v_kind,
    'Fulfillment ' || replace(NEW.to_status, '_', ' '),
    COALESCE(NEW.note, 'The fulfillment status changed.'),
    'fulfillment_request',
    NEW.fulfillment_request_id
  );

  IF NEW.actor_profile_id IS NOT NULL THEN
    INSERT INTO public.activity_logs (actor_profile_id, action, entity_type, entity_id, before, after)
    VALUES (
      NEW.actor_profile_id,
      'fulfillment.status',
      'fulfillment_request',
      NEW.fulfillment_request_id,
      jsonb_build_object('status', NEW.from_status),
      jsonb_build_object('status', NEW.to_status, 'note', NEW.note)
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.activity_on_adjustment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.activity_logs (actor_profile_id, action, entity_type, entity_id, after)
  VALUES (
    NEW.actor_profile_id,
    'adjustment.recorded',
    'adjustment',
    NEW.id,
    jsonb_build_object('amountMinor', NEW.amount_minor, 'reason', NEW.reason)
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.activity_on_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.actor_profile_id IS NOT NULL AND NEW.movement_type IN ('receipt', 'adjustment', 'write_off', 'dispatch') THEN
    INSERT INTO public.activity_logs (actor_profile_id, action, entity_type, entity_id, after)
    VALUES (
      NEW.actor_profile_id,
      'stock.' || NEW.movement_type,
      'inventory_movement',
      NEW.id,
      jsonb_build_object('movementType', NEW.movement_type, 'onHandDelta', NEW.on_hand_delta, 'reason', NEW.reason)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.activity_on_fee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.activity_logs (actor_profile_id, action, entity_type, entity_id, after)
  VALUES (
    NULL,
    'fee.saved',
    'charge_rule',
    NEW.id,
    jsonb_build_object('amountMinor', NEW.amount_minor, 'calculation', NEW.calculation)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reservations_notice ON public.reservations;
CREATE TRIGGER reservations_notice
  AFTER UPDATE OF status ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.notice_on_reservation();

DROP TRIGGER IF EXISTS purchases_notice ON public.purchases;
CREATE TRIGGER purchases_notice
  AFTER UPDATE OF status ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.notice_on_purchase();

DROP TRIGGER IF EXISTS payment_holds_notice ON public.purchase_payment_holds;
CREATE TRIGGER payment_holds_notice
  AFTER INSERT ON public.purchase_payment_holds
  FOR EACH ROW EXECUTE FUNCTION public.notice_on_payment_hold();

DROP TRIGGER IF EXISTS fulfillment_status_notice ON public.fulfillment_status_events;
CREATE TRIGGER fulfillment_status_notice
  AFTER INSERT ON public.fulfillment_status_events
  FOR EACH ROW EXECUTE FUNCTION public.notice_on_fulfillment_status();

DROP TRIGGER IF EXISTS adjustments_activity ON public.adjustments;
CREATE TRIGGER adjustments_activity
  AFTER INSERT ON public.adjustments
  FOR EACH ROW EXECUTE FUNCTION public.activity_on_adjustment();

DROP TRIGGER IF EXISTS stock_activity ON public.inventory_movements;
CREATE TRIGGER stock_activity
  AFTER INSERT ON public.inventory_movements
  FOR EACH ROW EXECUTE FUNCTION public.activity_on_stock();

DROP TRIGGER IF EXISTS fees_activity ON public.charge_rules;
CREATE TRIGGER fees_activity
  AFTER INSERT OR UPDATE ON public.charge_rules
  FOR EACH ROW EXECUTE FUNCTION public.activity_on_fee();

REVOKE ALL ON FUNCTION public.fulfillment_ids_for_warehouses(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_reseller(uuid, text, text, text, text, uuid) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.fulfillment_ids_for_warehouses(uuid[]) TO service_role;
    GRANT EXECUTE ON FUNCTION public.notify_reseller(uuid, text, text, text, text, uuid) TO service_role;
  END IF;
END $$;
