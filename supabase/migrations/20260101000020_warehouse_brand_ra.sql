-- Warehouses use the RA brand name. Existing SA labels are renamed in place.

UPDATE public.warehouses
SET
  name = regexp_replace(name, '\mSA\M', 'RA', 'g'),
  code = regexp_replace(code, '\mSA\M', 'RA', 'g')
WHERE name ~ '\mSA\M' OR code ~ '\mSA\M';
