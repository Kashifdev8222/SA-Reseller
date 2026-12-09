import { catalogQuerySchema, imageUploadSchema, namedRecordSchema, productPatchSchema, productWriteSchema } from '@sa/contracts';
import { Router } from 'express';
import { z } from 'zod';
import type { ApiEnv } from '../../lib/env.js';
import { releaseExpiredReservations } from '../../lib/jobs.js';
import { getServiceClient } from '../../lib/supabase.js';
import {
  asyncRoute,
  requireAuth,
  requirePermission,
  resolveActorFromSupabase,
  type Actor,
  type AuthResolver,
} from '../../middleware/access.js';
import { AppError } from '../../middleware/error.js';

type CardRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: string;
  packing_notes: string | null;
  created_at: string;
  category_name: string | null;
  category_slug: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  category_id: string | null;
  brand_id: string | null;
  wholesale_from_minor: number | null;
  retail_from_minor: number | null;
  available_quantity: number | null;
  image_path: string | null;
  primary_variant_id: string | null;
};

function slugify(value: string) {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return base || 'item';
}

function seesTrade(actor: Actor | null) {
  if (!actor) return false;
  if (actor.permissions.includes('catalog.write') || actor.permissions.includes('inventory.read')) return true;
  return actor.reseller?.status === 'active';
}

export function presentCard(row: CardRow, trade: boolean) {
  const available = Number(row.available_quantity ?? 0);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    status: row.status,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    brandName: row.brand_name,
    brandSlug: row.brand_slug,
    categoryId: row.category_id,
    brandId: row.brand_id,
    variantId: row.primary_variant_id,
    suggestedRetailMinor: row.retail_from_minor === null ? null : Number(row.retail_from_minor),
    inStock: available > 0,
    imagePath: row.image_path,
    ...(trade
      ? {
          wholesaleFromMinor: row.wholesale_from_minor === null ? null : Number(row.wholesale_from_minor),
          availableQuantity: available,
          packingNotes: row.packing_notes,
        }
      : {}),
  };
}

async function optionalActor(env: ApiEnv, header: string | undefined) {
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  try {
    return await resolveActorFromSupabase(env, token);
  } catch {
    return null;
  }
}

export function catalogRouter(env: ApiEnv, resolveActor?: AuthResolver) {
  const router = Router();
  const auth = requireAuth(env, resolveActor);

  router.get(
    '/catalog/categories',
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, slug, sort_order')
        .eq('is_active', true)
        .order('sort_order');
      if (error) throw new AppError(409, 'CONFLICT', 'Categories could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => ({ id: row.id, name: row.name, slug: row.slug, sortOrder: row.sort_order })),
      });
    }),
  );

  router.get(
    '/catalog/brands',
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase.from('brands').select('id, name, slug').eq('is_active', true).order('name');
      if (error) throw new AppError(409, 'CONFLICT', 'Brands could not be loaded.');
      res.json({ data: data ?? [] });
    }),
  );

  router.get(
    '/catalog/products',
    asyncRoute(async (req, res) => {
      const query = catalogQuerySchema.parse(req.query);
      void releaseExpiredReservations(env);
      const actor = await optionalActor(env, req.header('authorization'));
      const trade = seesTrade(actor);
      const supabase = getServiceClient(env);
      let request = supabase
        .from('catalog_cards')
        .select('*', { count: 'exact' })
        .eq('status', 'active');
      if (query.category) request = request.eq('category_slug', query.category);
      if (query.brand) request = request.eq('brand_slug', query.brand);
      if (query.q) {
        const term = query.q.replace(/[%_,]/g, '').trim();
        if (term) request = request.or(`name.ilike.%${term}%,brand_name.ilike.%${term}%,description.ilike.%${term}%`);
      }
      const priceColumn = trade ? 'wholesale_from_minor' : 'retail_from_minor';
      if (query.minPrice !== undefined) request = request.gte(priceColumn, query.minPrice);
      if (query.maxPrice !== undefined) request = request.lte(priceColumn, query.maxPrice);
      if (query.inStock === 'true') request = request.gt('available_quantity', 0);
      if (query.inStock === 'false') request = request.eq('available_quantity', 0);
      if (query.sort === 'name') request = request.order('name');
      else if (query.sort === 'price_asc') request = request.order(priceColumn, { ascending: true, nullsFirst: false });
      else if (query.sort === 'price_desc') request = request.order(priceColumn, { ascending: false, nullsFirst: false });
      else request = request.order('created_at', { ascending: false });

      const from = (query.page - 1) * query.limit;
      const { data, error, count } = await request.range(from, from + query.limit - 1);
      if (error) throw new AppError(409, 'CONFLICT', 'The catalog could not be loaded.');
      res.json({
        data: ((data ?? []) as CardRow[]).map((row) => presentCard(row, trade)),
        page: query.page,
        limit: query.limit,
        total: count ?? 0,
      });
    }),
  );

  router.get(
    '/catalog/products/:slug',
    asyncRoute(async (req, res) => {
      const actor = await optionalActor(env, req.header('authorization'));
      const trade = seesTrade(actor);
      const supabase = getServiceClient(env);
      const { data: product, error } = await supabase
        .from('products')
        .select('id, name, slug, description, status, packing_notes, categories(name, slug), brands(name, slug)')
        .eq('slug', req.params.slug)
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The product could not be loaded.');
      if (!product || (product.status !== 'active' && !trade)) {
        throw new AppError(404, 'NOT_FOUND', 'Product not found.');
      }
      const [variantResult, imageResult] = await Promise.all([
        supabase
          .from('product_variants')
          .select('id, sku, name, wholesale_price_minor, suggested_retail_minor, status, reservation_eligible')
          .eq('product_id', product.id)
          .eq('status', 'active'),
        supabase
          .from('product_images')
          .select('storage_path, alt_text')
          .eq('product_id', product.id)
          .order('is_primary', { ascending: false })
          .limit(4),
      ]);
      const { data: variants, error: variantError } = variantResult;
      const images = imageResult.data;
      if (variantError) throw new AppError(409, 'CONFLICT', 'The product could not be loaded.');
      const ids = (variants ?? []).map((variant) => variant.id);
      const { data: balances } = ids.length
        ? await supabase
            .from('inventory_balances')
            .select('variant_id, on_hand, reserved_quantity, payment_hold_quantity, allocated_quantity')
            .in('variant_id', ids)
        : { data: [] };
      const availableByVariant = new Map<string, number>();
      for (const balance of balances ?? []) {
        const available =
          balance.on_hand - balance.reserved_quantity - balance.payment_hold_quantity - balance.allocated_quantity;
        availableByVariant.set(balance.variant_id, (availableByVariant.get(balance.variant_id) ?? 0) + available);
      }
      const category = firstOf(product.categories as { name: string; slug: string } | { name: string; slug: string }[] | null);
      const brand = firstOf(product.brands as { name: string; slug: string } | { name: string; slug: string }[] | null);
      res.json({
        data: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          description: product.description,
          status: product.status,
          categoryName: category?.name ?? null,
          categorySlug: category?.slug ?? null,
          brandName: brand?.name ?? null,
          brandSlug: brand?.slug ?? null,
          imagePath: images?.[0]?.storage_path ?? null,
          images: (images ?? []).map((image) => ({ path: image.storage_path, alt: image.alt_text })),
          ...(trade ? { packingNotes: product.packing_notes } : {}),
          variants: (variants ?? []).map((variant) => {
            const available = availableByVariant.get(variant.id) ?? 0;
            return {
              id: variant.id,
              sku: trade ? variant.sku : undefined,
              name: variant.name,
              suggestedRetailMinor:
                variant.suggested_retail_minor === null ? null : Number(variant.suggested_retail_minor),
              reservationEligible: variant.reservation_eligible,
              inStock: available > 0,
              ...(trade
                ? {
                    sku: variant.sku,
                    wholesalePriceMinor: Number(variant.wholesale_price_minor),
                    availableQuantity: available,
                  }
                : {}),
            };
          }),
        },
      });
    }),
  );

  router.post(
    '/admin/categories',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = namedRecordSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('categories')
        .insert({ name: body.name, slug: `${slugify(body.name)}-${Date.now().toString(36)}` })
        .select('id, name, slug')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The category could not be saved.');
      res.status(201).json({ data });
    }),
  );

  router.patch(
    '/admin/categories/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = catalogNameSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('categories')
        .update({
          name: body.name,
          ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
        })
        .eq('id', req.params.id)
        .select('id, name, slug')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The category could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Category not found.');
      res.json({ data });
    }),
  );

  router.delete(
    '/admin/categories/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const outcome = await removeCatalogName(env, 'categories', 'category_id', req.params.id);
      res.json({ data: outcome });
    }),
  );

  router.post(
    '/admin/brands',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = namedRecordSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('brands')
        .insert({ name: body.name, slug: `${slugify(body.name)}-${Date.now().toString(36)}` })
        .select('id, name, slug')
        .single();
      if (error || !data) throw new AppError(409, 'CONFLICT', 'The brand could not be saved.');
      res.status(201).json({ data });
    }),
  );

  router.patch(
    '/admin/brands/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = catalogNameSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('brands')
        .update({
          name: body.name,
          ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
        })
        .eq('id', req.params.id)
        .select('id, name, slug')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The brand could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Brand not found.');
      res.json({ data });
    }),
  );

  router.delete(
    '/admin/brands/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const outcome = await removeCatalogName(env, 'brands', 'brand_id', req.params.id);
      res.json({ data: outcome });
    }),
  );

  router.get(
    '/admin/variants',
    auth,
    requirePermission('inventory.read'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('product_variants')
        .select('id, sku, name, products(name)')
        .eq('status', 'active')
        .order('sku');
      if (error) throw new AppError(409, 'CONFLICT', 'Variants could not be loaded.');
      res.json({
        data: (data ?? []).map((row) => {
          const product = firstOf(row.products as { name: string } | { name: string }[] | null);
          return { id: row.id, sku: row.sku, name: row.name, productName: product?.name ?? '' };
        }),
      });
    }),
  );

  router.get(
    '/admin/catalog',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (_req, res) => {
      const supabase = getServiceClient(env);
      const { data, error } = await supabase
        .from('catalog_cards')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new AppError(409, 'CONFLICT', 'The catalog could not be loaded.');
      const cards = (data ?? []) as CardRow[];
      const variantIds = cards.map((row) => row.primary_variant_id).filter((id): id is string => Boolean(id));
      const variants = variantIds.length
        ? await supabase.from('product_variants').select('id, sku, name').in('id', variantIds)
        : { data: [], error: null };
      if (variants.error) throw new AppError(409, 'CONFLICT', 'The catalog could not be loaded.');
      const variantById = new Map((variants.data ?? []).map((row) => [row.id as string, row]));
      res.json({
        data: cards.map((row) => {
          const variant = row.primary_variant_id ? variantById.get(row.primary_variant_id) : undefined;
          return {
            ...presentCard(row, true),
            sku: variant?.sku ?? '',
            variantName: variant?.name ?? 'Default',
          };
        }),
      });
    }),
  );

  router.post(
    '/admin/products',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const actor = res.locals.actor as Actor;
      const body = productWriteSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const slug = `${slugify(body.name)}-${Date.now().toString(36)}`;
      const { data: product, error } = await supabase
        .from('products')
        .insert({
          name: body.name,
          slug,
          description: body.description,
          category_id: body.categoryId ?? null,
          brand_id: body.brandId ?? null,
          packing_notes: body.packingNotes ?? null,
          status: body.status,
          created_by: actor.profileId,
          updated_by: actor.profileId,
        })
        .select('id, slug')
        .single();
      if (error || !product) throw new AppError(409, 'CONFLICT', 'The product could not be saved.');
      const { data: variant, error: variantError } = await supabase
        .from('product_variants')
        .insert({
          product_id: product.id,
          sku: body.sku,
          name: body.variantName,
          wholesale_price_minor: body.wholesalePriceMinor,
          suggested_retail_minor: body.suggestedRetailMinor ?? null,
        })
        .select('id, sku')
        .single();
      if (variantError || !variant) throw new AppError(409, 'CONFLICT', 'The product was saved, but the variant was not.');
      res.status(201).json({ data: { id: product.id, slug: product.slug, variantId: variant.id, sku: variant.sku } });
    }),
  );

  router.patch(
    '/admin/products/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = productPatchSchema.parse(req.body);
      const supabase = getServiceClient(env);
      const productUpdate: Record<string, unknown> = { updated_by: (res.locals.actor as Actor).profileId };
      if (body.name !== undefined) productUpdate.name = body.name;
      if (body.description !== undefined) productUpdate.description = body.description;
      if (body.categoryId !== undefined) productUpdate.category_id = body.categoryId;
      if (body.brandId !== undefined) productUpdate.brand_id = body.brandId;
      if (body.packingNotes !== undefined) productUpdate.packing_notes = body.packingNotes;
      if (body.status !== undefined) productUpdate.status = body.status;
      const { data, error } = await supabase
        .from('products')
        .update(productUpdate)
        .eq('id', req.params.id)
        .select('id, status, name')
        .maybeSingle();
      if (error) throw new AppError(409, 'CONFLICT', 'The product could not be saved.');
      if (!data) throw new AppError(404, 'NOT_FOUND', 'Product not found.');
      if (
        body.wholesalePriceMinor !== undefined ||
        body.suggestedRetailMinor !== undefined ||
        body.sku !== undefined ||
        body.variantName !== undefined
      ) {
        let variantId = body.variantId;
        if (!variantId) {
          const { data: variant } = await supabase
            .from('product_variants')
            .select('id')
            .eq('product_id', data.id)
            .eq('status', 'active')
            .limit(1)
            .maybeSingle();
          variantId = variant?.id;
        }
        if (!variantId) throw new AppError(409, 'CONFLICT', 'This product has no variant to price.');
        const priceUpdate: Record<string, unknown> = {};
        if (body.wholesalePriceMinor !== undefined) priceUpdate.wholesale_price_minor = body.wholesalePriceMinor;
        if (body.suggestedRetailMinor !== undefined) priceUpdate.suggested_retail_minor = body.suggestedRetailMinor;
        if (body.sku !== undefined) priceUpdate.sku = body.sku;
        if (body.variantName !== undefined) priceUpdate.name = body.variantName;
        const { error: priceError } = await supabase.from('product_variants').update(priceUpdate).eq('id', variantId);
        if (priceError) {
          throw new AppError(409, 'CONFLICT', priceError.message.includes('duplicate') ? 'That SKU is already used.' : 'The price could not be saved.');
        }
      }
      res.json({ data: { id: data.id, name: data.name, status: data.status } });
    }),
  );

  router.delete(
    '/admin/products/:id',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const supabase = getServiceClient(env);
      const productId = req.params.id;
      const variants = await supabase.from('product_variants').select('id').eq('product_id', productId);
      if (variants.error) throw new AppError(409, 'CONFLICT', 'The product could not be removed.');
      const variantIds = (variants.data ?? []).map((row) => row.id as string);
      const onRecord = await productIsOnRecord(supabase, variantIds);
      if (onRecord) {
        const archived = await supabase.from('products').update({ status: 'archived' }).eq('id', productId).select('id').maybeSingle();
        if (archived.error || !archived.data) throw new AppError(409, 'CONFLICT', 'The product could not be archived.');
        res.json({ data: { id: productId, removed: false, archived: true } });
        return;
      }
      if (variantIds.length > 0) {
        await supabase.from('product_images').delete().eq('product_id', productId);
        await supabase.from('inventory_balances').delete().in('variant_id', variantIds);
        const removedVariants = await supabase.from('product_variants').delete().in('id', variantIds).select('id');
        if (removedVariants.error) {
          await supabase.from('products').update({ status: 'archived' }).eq('id', productId);
          res.json({ data: { id: productId, removed: false, archived: true } });
          return;
        }
      } else {
        await supabase.from('product_images').delete().eq('product_id', productId);
      }
      const removed = await supabase.from('products').delete().eq('id', productId).select('id').maybeSingle();
      if (removed.error || !removed.data) {
        await supabase.from('products').update({ status: 'archived' }).eq('id', productId);
        res.json({ data: { id: productId, removed: false, archived: true } });
        return;
      }
      res.json({ data: { id: productId, removed: true, archived: false } });
    }),
  );

  router.post(
    '/admin/products/:id/images',
    auth,
    requirePermission('catalog.write'),
    asyncRoute(async (req, res) => {
      const body = imageUploadSchema.parse(req.body);
      const bytes = Buffer.from(body.dataBase64, 'base64');
      if (bytes.length < 32 || bytes.length > 1_800_000) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Use a JPEG, PNG, or WebP under 1.5 MB.');
      }
      const extension = body.contentType === 'image/png' ? 'png' : body.contentType === 'image/webp' ? 'webp' : 'jpg';
      const objectPath = `${req.params.id}/${Date.now()}.${extension}`;
      const supabase = getServiceClient(env);
      const uploaded = await supabase.storage.from('product-images').upload(objectPath, bytes, {
        contentType: body.contentType,
        upsert: false,
      });
      if (uploaded.error) {
        throw new AppError(409, 'CONFLICT', 'The photo could not be stored.');
      }
      const publicUrl = supabase.storage.from('product-images').getPublicUrl(objectPath).data.publicUrl;
      await supabase.from('product_images').update({ is_primary: false }).eq('product_id', req.params.id);
      const { error } = await supabase.from('product_images').insert({
        product_id: req.params.id,
        storage_path: publicUrl,
        alt_text: body.alt ?? '',
        is_primary: true,
      });
      if (error) throw new AppError(409, 'CONFLICT', 'The photo was stored, but the catalog record was not.');
      res.status(201).json({ data: { imagePath: publicUrl } });
    }),
  );

  return router;
}

const catalogNameSchema = namedRecordSchema.extend({
  isActive: z.boolean().optional(),
});

async function productIsOnRecord(
  supabase: ReturnType<typeof getServiceClient>,
  variantIds: string[],
) {
  if (variantIds.length === 0) return false;
  const tables = ['reservation_items', 'purchase_items', 'fulfillment_items', 'stock_allocations', 'inventory_movements'] as const;
  for (const table of tables) {
    const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).in('variant_id', variantIds);
    if (error) throw new AppError(409, 'CONFLICT', 'The product could not be removed.');
    if ((count ?? 0) > 0) return true;
  }
  return false;
}

async function removeCatalogName(
  env: ApiEnv,
  table: 'categories' | 'brands',
  productColumn: 'category_id' | 'brand_id',
  id: string,
) {
  const supabase = getServiceClient(env);
  const used = await supabase.from('products').select('id', { count: 'exact', head: true }).eq(productColumn, id);
  if (used.error) throw new AppError(409, 'CONFLICT', 'That record could not be removed.');
  if ((used.count ?? 0) > 0) {
    const hidden = await supabase.from(table).update({ is_active: false }).eq('id', id).select('id').maybeSingle();
    if (hidden.error || !hidden.data) throw new AppError(409, 'CONFLICT', 'That record could not be removed.');
    return { id, removed: false, archived: true };
  }
  const removed = await supabase.from(table).delete().eq('id', id).select('id').maybeSingle();
  if (removed.error || !removed.data) throw new AppError(409, 'CONFLICT', 'That record could not be removed.');
  return { id, removed: true, archived: false };
}

function firstOf<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
