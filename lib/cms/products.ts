import { getDb, newId, nowIso, withTransaction } from "@/lib/db";
import { writeAudit } from "@/lib/cms/audit";
import type { ProductRecord } from "@/lib/cms/types";
import type { Product } from "@/content/products-client";
import { resolveProductAgeSuitability } from "@/lib/baby-age";
import {
  normalizeColourVariationsEnabled,
  normalizeLinkedOptionGroups,
} from "@/lib/commerce/linked-options";
import { toSafePlainText } from "@/lib/sanitize-html";
import {
  assertUniqueVariationSkus,
  availableFromSizeVariations,
  minVariationPrice,
  normalizeSizeVariations,
  parseOptionalStockQuantity,
  productHasSizeVariations,
  stockStatusFromSizeVariations,
  type SizeVariation,
} from "@/lib/commerce/size-variations";
import { syncProductVariations } from "@/lib/commerce/inventory";

type ProductRow = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  status: string;
  available: number;
  featured: number;
  primary_category_slug: string | null;
  payload_json: string;
  stock_quantity: number | null;
  stock_version: number;
  created_at: string;
  updated_at: string;
};

function rowToRecord(row: ProductRow): ProductRecord {
  const payload = JSON.parse(row.payload_json) as Omit<
    ProductRecord,
    | "id"
    | "slug"
    | "sku"
    | "name"
    | "status"
    | "available"
    | "featured"
    | "primaryCategorySlug"
    | "stockVersion"
    | "createdAt"
    | "updatedAt"
  >;
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    status: row.status as ProductRecord["status"],
    available: Boolean(row.available),
    featured: Boolean(row.featured),
    primaryCategorySlug: row.primary_category_slug,
    categorySlugs: payload.categorySlugs || [],
    shortDescription: payload.shortDescription || "",
    description: payload.description || "",
    highlights: Array.isArray(payload.highlights)
      ? payload.highlights.filter((h): h is string => typeof h === "string")
      : [],
    ageMinMonths:
      typeof payload.ageMinMonths === "number" ? payload.ageMinMonths : null,
    ageMaxMonths:
      typeof payload.ageMaxMonths === "number" ? payload.ageMaxMonths : null,
    ageAllAges: Boolean(payload.ageAllAges),
    ageReviewed: Boolean(payload.ageReviewed),
    image: payload.image || "",
    imageAlt: payload.imageAlt || "",
    images: payload.images || [],
    pricing: payload.pricing,
    attributes: payload.attributes || [],
    stockStatus: payload.stockStatus || (row.available ? "instock" : "outofstock"),
    sourceUrl: payload.sourceUrl || "",
    seo: payload.seo || { title: row.name, description: "", ogImage: "" },
    relatedProductIds: normalizeProductIdList(payload.relatedProductIds),
    upsellProductIds: normalizeProductIdList(
      (payload as { upsellProductIds?: unknown }).upsellProductIds,
    ),
    crossSellProductIds: normalizeProductIdList(
      (payload as { crossSellProductIds?: unknown }).crossSellProductIds,
    ),
    saleStartsAt: payload.saleStartsAt ?? null,
    saleEndsAt: payload.saleEndsAt ?? null,
    isNewArrival: Boolean(payload.isNewArrival),
    arrivalDate:
      typeof payload.arrivalDate === "string" && payload.arrivalDate.trim()
        ? payload.arrivalDate.trim().slice(0, 10)
        : null,
    firstPublishedAt:
      typeof payload.firstPublishedAt === "string" &&
      payload.firstPublishedAt.trim()
        ? payload.firstPublishedAt.trim()
        : null,
    sizeVariations: normalizeSizeVariations(
      (payload as { sizeVariations?: unknown }).sizeVariations,
    ),
    linkedOptionGroups: normalizeLinkedOptionGroups(
      (payload as { linkedOptionGroups?: unknown }).linkedOptionGroups,
    ),
    colourVariationsEnabled: normalizeColourVariationsEnabled(
      (payload as { colourVariationsEnabled?: unknown }).colourVariationsEnabled,
    ),
    stockQuantity:
      row.stock_quantity != null && row.stock_quantity !== undefined
        ? row.stock_quantity
        : parseOptionalStockQuantity(
            (payload as { stockQuantity?: unknown }).stockQuantity,
          ),
    stockVersion: row.stock_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toStorefrontProduct(r: ProductRecord): Product {
  const sizeVariations = r.sizeVariations || [];
  const hasSizes = productHasSizeVariations(sizeVariations);
  const available = hasSizes
    ? availableFromSizeVariations(sizeVariations)
    : r.stockQuantity != null
      ? r.available && r.stockQuantity > 0
      : r.available;
  const stockStatus = hasSizes
    ? stockStatusFromSizeVariations(sizeVariations)
    : available
      ? "instock"
      : "outofstock";
  const minPrice = hasSizes ? minVariationPrice(sizeVariations) : null;
  let pricing = r.pricing;
  if (hasSizes && minPrice != null) {
    const discounted = sizeVariations.filter(
      (v) =>
        v.compareAtPrice != null &&
        Number.isFinite(v.compareAtPrice) &&
        v.compareAtPrice > v.price,
    );
    if (discounted.length > 0) {
      const cheapest = [...discounted].sort((a, b) => a.price - b.price)[0]!;
      pricing = {
        currency: r.pricing?.currency || "PKR",
        price: cheapest.price,
        regularPrice: cheapest.compareAtPrice ?? cheapest.price,
        salePrice: cheapest.price,
        onSale: true,
      };
    } else {
      pricing = {
        currency: r.pricing?.currency || "PKR",
        price: minPrice,
        regularPrice: minPrice,
        salePrice: null,
        onSale: false,
      };
    }
  }

  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    categorySlug: r.primaryCategorySlug || r.categorySlugs[0] || "accessories",
    categorySlugs: r.categorySlugs,
    image: r.image,
    imageAlt: r.imageAlt,
    images: r.images,
    shortDescription: toSafePlainText(r.shortDescription || "", 2_000),
    description: toSafePlainText(
      r.description || r.shortDescription || "",
      20_000,
    ),
    highlights: r.highlights || [],
    ageMinMonths: r.ageMinMonths,
    ageMaxMonths: r.ageMaxMonths,
    ageAllAges: r.ageAllAges,
    ageReviewed: r.ageReviewed,
    ageSuitability: resolveProductAgeSuitability({
      name: r.name,
      shortDescription: r.shortDescription,
      description: r.description,
      ageAllAges: r.ageAllAges,
      ageMinMonths: r.ageMinMonths,
      ageMaxMonths: r.ageMaxMonths,
      ageReviewed: r.ageReviewed,
    }),
    featured: r.featured,
    available,
    sku: r.sku,
    sourceUrl: r.sourceUrl,
    pricing,
    attributes: r.attributes,
    stockStatus,
    sizeVariations,
    linkedOptionGroups: r.linkedOptionGroups || [],
    colourVariationsEnabled: Boolean(r.colourVariationsEnabled),
    relatedProductIds: r.relatedProductIds || [],
    upsellProductIds: r.upsellProductIds || [],
    crossSellProductIds: r.crossSellProductIds || [],
    stockQuantity: hasSizes ? null : r.stockQuantity,
    isNewArrival: Boolean(r.isNewArrival),
    arrivalDate: r.arrivalDate ?? null,
    firstPublishedAt: r.firstPublishedAt ?? null,
    saleStartsAt: r.saleStartsAt ?? null,
    saleEndsAt: r.saleEndsAt ?? null,
    importedAt: r.createdAt,
  };
}

/** Ordered unique product IDs for CMS relation fields (never invents links). */
export function normalizeProductIdList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const id = String(raw || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * firstPublishedAt is set once on first publish and never cleared or refreshed.
 * Callers may supply an explicit value only when the stamp is still null
 * (seed / migration backfill). Client patches cannot overwrite an existing stamp.
 */
export function resolveFirstPublishedAt(input: {
  existing: { firstPublishedAt: string | null; status: string } | null;
  nextStatus: ProductRecord["status"];
  patchValue?: string | null;
  now?: string;
}): string | null {
  const current = input.existing?.firstPublishedAt ?? null;
  if (current) return current;
  if (typeof input.patchValue === "string" && input.patchValue.trim()) {
    return input.patchValue.trim();
  }
  const wasPublished = input.existing?.status === "published";
  if (input.nextStatus === "published" && !wasPublished) {
    return input.now ?? nowIso();
  }
  return null;
}

export function listCmsProducts(opts?: {
  includeArchived?: boolean;
  status?: string;
  q?: string;
}) {
  const db = getDb();
  let sql = `SELECT * FROM cms_products WHERE 1=1`;
  const params: (string | number)[] = [];
  if (!opts?.includeArchived) {
    sql += ` AND status != 'archived'`;
  }
  if (opts?.status) {
    sql += ` AND status = ?`;
    params.push(opts.status);
  }
  if (opts?.q?.trim()) {
    sql += ` AND (name LIKE ? OR slug LIKE ? OR IFNULL(sku,'') LIKE ?)`;
    const like = `%${opts.q.trim()}%`;
    params.push(like, like, like);
  }
  sql += ` ORDER BY updated_at DESC`;
  return (db.prepare(sql).all(...params) as ProductRow[]).map(rowToRecord);
}

export function getCmsProductById(id: string): ProductRecord | null {
  const row = getDb()
    .prepare(`SELECT * FROM cms_products WHERE id = ?`)
    .get(id) as ProductRow | undefined;
  return row ? rowToRecord(row) : null;
}

export function getCmsProductBySlug(
  slug: string,
  opts?: { includeDraft?: boolean },
): ProductRecord | null {
  const row = getDb()
    .prepare(`SELECT * FROM cms_products WHERE slug = ?`)
    .get(slug) as ProductRow | undefined;
  if (!row) return null;
  const rec = rowToRecord(row);
  if (!opts?.includeDraft && rec.status !== "published") return null;
  return rec;
}

export function listPublishedProducts(): ProductRecord[] {
  return (
    getDb()
      .prepare(`SELECT * FROM cms_products WHERE status = 'published' ORDER BY name ASC`)
      .all() as ProductRow[]
  ).map(rowToRecord);
}

function resolveSizeVariations(
  input: Partial<ProductRecord>,
  existing?: SizeVariation[],
): SizeVariation[] {
  if (input.sizeVariations !== undefined) {
    return normalizeSizeVariations(input.sizeVariations);
  }
  return existing ? normalizeSizeVariations(existing) : [];
}

function payloadFromRecord(r: Partial<ProductRecord> & Pick<ProductRecord, "name">) {
  const sizeVariations = normalizeSizeVariations(r.sizeVariations);
  const hasSizes = productHasSizeVariations(sizeVariations);
  const stockQuantity = hasSizes
    ? null
    : parseOptionalStockQuantity(r.stockQuantity);
  let available = r.available !== false;
  let stockStatus =
    r.stockStatus || (available ? "instock" : "outofstock");
  if (hasSizes) {
    available = availableFromSizeVariations(sizeVariations);
    stockStatus = stockStatusFromSizeVariations(sizeVariations);
  } else if (stockQuantity != null) {
    available = available && stockQuantity > 0;
    stockStatus = available ? "instock" : "outofstock";
  }
  return {
    categorySlugs: r.categorySlugs || [],
    shortDescription: r.shortDescription || "",
    description: r.description || "",
    highlights: Array.isArray(r.highlights)
      ? r.highlights.map((h) => String(h).trim()).filter(Boolean)
      : [],
    ageMinMonths: r.ageMinMonths ?? null,
    ageMaxMonths: r.ageMaxMonths ?? null,
    ageAllAges: Boolean(r.ageAllAges),
    ageReviewed: Boolean(r.ageReviewed),
    image: r.image || "",
    imageAlt: r.imageAlt || "",
    images: r.images || [],
    pricing: r.pricing ?? null,
    attributes: r.attributes || [],
    stockStatus,
    sizeVariations,
    linkedOptionGroups: normalizeLinkedOptionGroups(r.linkedOptionGroups),
    colourVariationsEnabled: normalizeColourVariationsEnabled(
      r.colourVariationsEnabled,
    ),
    stockQuantity,
    sourceUrl: r.sourceUrl || "",
    seo: r.seo || { title: r.name, description: "", ogImage: "" },
    relatedProductIds: normalizeProductIdList(r.relatedProductIds),
    upsellProductIds: normalizeProductIdList(r.upsellProductIds),
    crossSellProductIds: normalizeProductIdList(r.crossSellProductIds),
    saleStartsAt: r.saleStartsAt ?? null,
    saleEndsAt: r.saleEndsAt ?? null,
    isNewArrival: Boolean(r.isNewArrival),
    arrivalDate: r.arrivalDate ?? null,
    firstPublishedAt: r.firstPublishedAt ?? null,
    _derivedAvailable: available,
  };
}

export function assertUniqueProduct(slug: string, sku: string | null, excludeId?: string) {
  const db = getDb();
  const slugRow = db
    .prepare(`SELECT id FROM cms_products WHERE slug = ?`)
    .get(slug) as { id: string } | undefined;
  if (slugRow && slugRow.id !== excludeId) {
    throw Object.assign(new Error("Slug already in use."), { status: 400 });
  }
  if (sku) {
    const skuRow = db
      .prepare(`SELECT id FROM cms_products WHERE sku = ? AND sku IS NOT NULL`)
      .get(sku) as { id: string } | undefined;
    if (skuRow && skuRow.id !== excludeId) {
      throw Object.assign(new Error("SKU already in use."), { status: 400 });
    }
  }
}

export function createCmsProduct(
  input: Partial<ProductRecord> & { name: string; slug: string },
  actorId: string,
) {
  const sizeVariations = resolveSizeVariations(input);
  assertUniqueProduct(input.slug, input.sku ?? null);
  assertUniqueVariationSkus(sizeVariations, input.sku ?? null);
  const id = input.id || newId("prod");
  const at = nowIso();
  const draft: ProductRecord = {
    id,
    slug: input.slug,
    sku: input.sku ?? null,
    name: input.name,
    status: input.status || "draft",
    available: input.available ?? true,
    featured: input.featured ?? false,
    primaryCategorySlug: input.primaryCategorySlug ?? null,
    categorySlugs: input.categorySlugs || [],
    shortDescription: input.shortDescription || "",
    description: input.description || "",
    highlights: input.highlights || [],
    ageMinMonths: input.ageMinMonths ?? null,
    ageMaxMonths: input.ageMaxMonths ?? null,
    ageAllAges: input.ageAllAges ?? false,
    ageReviewed: input.ageReviewed ?? false,
    image: input.image || "",
    imageAlt: input.imageAlt || "",
    images: input.images || [],
    pricing: input.pricing ?? null,
    attributes: input.attributes || [],
    stockStatus: input.stockStatus || "instock",
    sourceUrl: input.sourceUrl || "",
    seo: input.seo || { title: input.name, description: "", ogImage: "" },
    relatedProductIds: normalizeProductIdList(input.relatedProductIds),
    upsellProductIds: normalizeProductIdList(input.upsellProductIds),
    crossSellProductIds: normalizeProductIdList(input.crossSellProductIds),
    saleStartsAt: input.saleStartsAt ?? null,
    saleEndsAt: input.saleEndsAt ?? null,
    isNewArrival: input.isNewArrival ?? false,
    arrivalDate: input.arrivalDate ?? null,
    firstPublishedAt: null,
    sizeVariations,
    linkedOptionGroups: normalizeLinkedOptionGroups(input.linkedOptionGroups),
    colourVariationsEnabled: normalizeColourVariationsEnabled(
      input.colourVariationsEnabled,
    ),
    stockQuantity: parseOptionalStockQuantity(input.stockQuantity),
    stockVersion: 1,
    createdAt: at,
    updatedAt: at,
  };
  draft.firstPublishedAt = resolveFirstPublishedAt({
    existing: null,
    nextStatus: draft.status,
    patchValue: input.firstPublishedAt,
    now: at,
  });
  const payload = payloadFromRecord(draft);
  const { _derivedAvailable, ...payloadJson } = payload;

  withTransaction(() => {
    getDb()
      .prepare(
        `INSERT INTO cms_products
         (id, slug, sku, name, status, available, featured, primary_category_slug,
          payload_json, stock_quantity, stock_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(
        draft.id,
        draft.slug,
        draft.sku,
        draft.name,
        draft.status,
        _derivedAvailable ? 1 : 0,
        draft.featured ? 1 : 0,
        draft.primaryCategorySlug,
        JSON.stringify(payloadJson),
        payloadJson.stockQuantity,
        at,
        at,
      );
    syncProductVariations(id, sizeVariations);
  });
  writeAudit({
    actorId,
    action: "product.create",
    entityType: "product",
    entityId: id,
  });
  return getCmsProductById(id)!;
}

export function updateCmsProduct(
  id: string,
  patch: Partial<ProductRecord>,
  actorId: string,
  opts?: { expectedStockVersion?: number },
) {
  const existing = getCmsProductById(id);
  if (!existing) throw Object.assign(new Error("Product not found."), { status: 404 });

  if (
    opts?.expectedStockVersion != null &&
    opts.expectedStockVersion !== existing.stockVersion
  ) {
    throw Object.assign(
      new Error(
        "Stock was updated elsewhere (order/inventory). Reload before saving availability.",
      ),
      { status: 409 },
    );
  }

  const nextSlug = patch.slug ?? existing.slug;
  const nextSku = patch.sku !== undefined ? patch.sku : existing.sku;
  const sizeVariations = resolveSizeVariations(patch, existing.sizeVariations);
  assertUniqueProduct(nextSlug, nextSku, id);
  assertUniqueVariationSkus(sizeVariations, nextSku);

  const stockChanging =
    (patch.available !== undefined && patch.available !== existing.available) ||
    (patch.stockQuantity !== undefined &&
      parseOptionalStockQuantity(patch.stockQuantity) !== existing.stockQuantity) ||
    (patch.sizeVariations !== undefined &&
      JSON.stringify(normalizeSizeVariations(patch.sizeVariations)) !==
        JSON.stringify(existing.sizeVariations));

  const nextStatus = (patch.status ?? existing.status) as ProductRecord["status"];
  const next: ProductRecord = {
    ...existing,
    ...patch,
    slug: nextSlug,
    sku: nextSku,
    status: nextStatus,
    sizeVariations,
    linkedOptionGroups:
      patch.linkedOptionGroups !== undefined
        ? normalizeLinkedOptionGroups(patch.linkedOptionGroups)
        : existing.linkedOptionGroups || [],
    colourVariationsEnabled:
      patch.colourVariationsEnabled !== undefined
        ? normalizeColourVariationsEnabled(patch.colourVariationsEnabled)
        : normalizeColourVariationsEnabled(existing.colourVariationsEnabled),
    stockQuantity: productHasSizeVariations(sizeVariations)
      ? null
      : patch.stockQuantity !== undefined
        ? parseOptionalStockQuantity(patch.stockQuantity)
        : existing.stockQuantity,
    stockVersion: stockChanging
      ? existing.stockVersion + 1
      : existing.stockVersion,
    firstPublishedAt: resolveFirstPublishedAt({
      existing,
      nextStatus,
      patchValue: patch.firstPublishedAt,
    }),
    updatedAt: nowIso(),
  };

  const payload = payloadFromRecord(next);
  const { _derivedAvailable, ...payloadJson } = payload;

  withTransaction(() => {
    // Re-check version inside the write lock so a concurrent order deduction
    // (which bumps stock_version) cannot be overwritten by a stale CMS save.
    if (opts?.expectedStockVersion != null) {
      const result = getDb()
        .prepare(
          `UPDATE cms_products SET
             slug = ?, sku = ?, name = ?, status = ?, available = ?, featured = ?,
             primary_category_slug = ?, payload_json = ?, stock_quantity = ?,
             stock_version = ?, updated_at = ?
           WHERE id = ? AND stock_version = ?`,
        )
        .run(
          next.slug,
          next.sku,
          next.name,
          next.status,
          _derivedAvailable ? 1 : 0,
          next.featured ? 1 : 0,
          next.primaryCategorySlug,
          JSON.stringify(payloadJson),
          payloadJson.stockQuantity,
          next.stockVersion,
          next.updatedAt,
          id,
          opts.expectedStockVersion,
        );
      if (result.changes !== 1) {
        throw Object.assign(
          new Error(
            "Stock was updated elsewhere (order/inventory). Reload before saving availability.",
          ),
          { status: 409 },
        );
      }
    } else {
      getDb()
        .prepare(
          `UPDATE cms_products SET
             slug = ?, sku = ?, name = ?, status = ?, available = ?, featured = ?,
             primary_category_slug = ?, payload_json = ?, stock_quantity = ?,
             stock_version = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(
          next.slug,
          next.sku,
          next.name,
          next.status,
          _derivedAvailable ? 1 : 0,
          next.featured ? 1 : 0,
          next.primaryCategorySlug,
          JSON.stringify(payloadJson),
          payloadJson.stockQuantity,
          next.stockVersion,
          next.updatedAt,
          id,
        );
    }
    syncProductVariations(id, sizeVariations);
  });
  writeAudit({
    actorId,
    action: "product.update",
    entityType: "product",
    entityId: id,
  });
  return getCmsProductById(id)!;
}

export function archiveCmsProduct(id: string, actorId: string) {
  return updateCmsProduct(id, { status: "archived" }, actorId);
}

/** Inventory bump used by order flows — increments stock_version. */
export function bumpProductStockVersion(productId: string) {
  withTransaction(() => {
    getDb()
      .prepare(
        `UPDATE cms_products SET stock_version = stock_version + 1, updated_at = ? WHERE id = ?`,
      )
      .run(nowIso(), productId);
  });
}
