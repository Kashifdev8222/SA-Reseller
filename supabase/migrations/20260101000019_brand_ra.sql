-- New invoices use the RA Reseller number prefix. Already-issued numbers stay as they are.

DO $$
DECLARE
  fn text;
  def text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.apply_verified_wholesale_payment(uuid,bigint,text,boolean,uuid)',
    'public.record_staff_adjustment(uuid,uuid,uuid,bigint,text)',
    'public.transition_fulfillment(uuid,uuid,text,text)'
  ]
  LOOP
    def := pg_get_functiondef(fn::regprocedure);
    IF position('SA-' in def) > 0 THEN
      EXECUTE replace(def, 'SA-', 'RA-');
    END IF;
  END LOOP;
END $$;
