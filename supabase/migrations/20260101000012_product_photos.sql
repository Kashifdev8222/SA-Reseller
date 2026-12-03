-- Product photos and four more catalog rows. Images are files on the site, not a copied shop's assets.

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
  ) AS image_path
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
END $$;

INSERT INTO public.categories (id, name, slug, sort_order) VALUES
  ('10000000-0000-4000-8000-000000000014', 'Kitchen', 'kitchen', 4),
  ('10000000-0000-4000-8000-000000000015', 'Textiles', 'textiles', 5),
  ('10000000-0000-4000-8000-000000000016', 'Audio', 'audio', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (id, category_id, brand_id, name, slug, description, status) VALUES
  ('10000000-0000-4000-8000-000000000037', '10000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000021', 'Steel kettle', 'steel-kettle', 'A stainless kettle for everyday wholesale orders.', 'active'),
  ('10000000-0000-4000-8000-000000000038', '10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000022', 'Table lamp', 'table-lamp', 'A compact table lamp with a linen shade.', 'active'),
  ('10000000-0000-4000-8000-000000000039', '10000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000022', 'Cotton towels', 'cotton-towels', 'A pair of cotton hand towels.', 'active'),
  ('10000000-0000-4000-8000-00000000003a', '10000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000021', 'Studio headphones', 'studio-headphones', 'Over-ear headphones for desk and travel.', 'active')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_variants (
  id, product_id, sku, name, wholesale_price_minor, suggested_retail_minor, status
) VALUES
  ('10000000-0000-4000-8000-000000000047', '10000000-0000-4000-8000-000000000037', 'KETTLE-STEEL', 'Default', 1400, 3200, 'active'),
  ('10000000-0000-4000-8000-000000000048', '10000000-0000-4000-8000-000000000038', 'LAMP-TABLE', 'Default', 2200, 4800, 'active'),
  ('10000000-0000-4000-8000-000000000049', '10000000-0000-4000-8000-000000000039', 'TOWEL-COTTON', 'Default', 800, 1800, 'active'),
  ('10000000-0000-4000-8000-00000000004a', '10000000-0000-4000-8000-00000000003a', 'HEADPHONE-STUDIO', 'Default', 2800, 5900, 'active')
ON CONFLICT (sku) DO NOTHING;

DO $$
DECLARE
  pair record;
BEGIN
  FOR pair IN
    SELECT *
    FROM (VALUES
      ('10000000-0000-4000-8000-000000000047'::uuid, 18),
      ('10000000-0000-4000-8000-000000000048'::uuid, 9),
      ('10000000-0000-4000-8000-000000000049'::uuid, 40),
      ('10000000-0000-4000-8000-00000000004a'::uuid, 15)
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

INSERT INTO public.product_images (product_id, storage_path, alt_text, is_primary)
SELECT p.id, img.path, p.name, true
FROM (
  VALUES
    ('stoneware-mug', '/catalog/stoneware-mug.jpg'),
    ('cotton-tote', '/catalog/cotton-tote.jpg'),
    ('cedar-candle', '/catalog/cedar-candle.jpg'),
    ('linen-notebook', '/catalog/linen-notebook.jpg'),
    ('glass-carafe', '/catalog/glass-carafe.jpg'),
    ('wool-throw', '/catalog/wool-throw.jpg'),
    ('steel-kettle', '/catalog/steel-kettle.jpg'),
    ('table-lamp', '/catalog/table-lamp.jpg'),
    ('cotton-towels', '/catalog/cotton-towels.jpg'),
    ('studio-headphones', '/catalog/studio-headphones.jpg')
) AS img(slug, path)
JOIN public.products p ON p.slug = img.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_images existing WHERE existing.product_id = p.id
);
