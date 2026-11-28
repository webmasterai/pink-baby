/**
 * Bulk stock updates apply only to explicitly selected product/variation rows.
 * Always preview before apply; apply requires a matching previewToken.
 */
import { createHash } from "node:crypto";
import { getDb, nowIso, withTransaction } from "@/lib/db";
import { writeAudit } from "@/lib/cms/audit";
import { getCmsProductById } from "@/lib/cms/products";
import {
  productHasSizeVariations,
  type SizeVariation,
} from "@/lib/commerce/size-variations";
import { listVariationsForProduct, syncProductVariations } from "@/lib/commerce/inventory";

export type BulkStockTarget = {
  productId: string;
  /** When set, updates that size variation only. When null/omitted, simple product stock. */
  variationId?: string | null;
  mode: "set" | "adjust";
  value: number;
};

export type BulkStockPreviewLine = {
  productId: string;
  productName: string;
  variationId: string | null;
  sizeLabel: string | null;
  sku: string | null;
  before: number | null;
  after: number | null;
  mode: "set" | "adjust";
  value: number;
  error?: string;
};

export type BulkStockPreview = {
  previewToken: string;
  lines: BulkStockPreviewLine[];
  applicableCount: number;
  errorCount: number;
};

function computeAfter(
  before: number | null,
  mode: "set" | "adjust",
  value: number,
): number | null {
  if (!Number.isFinite(value)) return null;
  if (mode === "set") {
    if (value < 0) return null;
    return Math.floor(value);
  }
  if (before == null) return null;
  const next = before + Math.trunc(value);
  return next < 0 ? null : next;
}

function previewTokenFor(lines: BulkStockPreviewLine[]): string {
  const payload = lines.map((l) => ({
    productId: l.productId,
    variationId: l.variationId,
    mode: l.mode,
    value: l.value,
    before: l.before,
    after: l.after,
    error: l.error || null,
  }));
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function payloadStockFields(product: NonNullable<ReturnType<typeof getCmsProductById>>, opts: {
  sizeVariations: SizeVariation[];
  stockQuantity: number | null;
  available: boolean;
  stockStatus: string;
}) {
  return {
    categorySlugs: product.categorySlugs,
    shortDescription: product.shortDescription,
    description: product.description,
    highlights: product.highlights,
    ageMinMonths: product.ageMinMonths,
    ageMaxMonths: product.ageMaxMonths,
    ageAllAges: product.ageAllAges,
    ageReviewed: product.ageReviewed,
    image: product.image,
    imageAlt: product.imageAlt,
    images: product.images,
    pricing: product.pricing,
    attributes: product.attributes,
    stockStatus: opts.stockStatus,
    sizeVariations: opts.sizeVariations,
    stockQuantity: opts.stockQuantity,
    sourceUrl: product.sourceUrl,
    seo: product.seo,
    relatedProductIds: product.relatedProductIds,
    upsellProductIds: product.upsellProductIds || [],
    crossSellProductIds: product.crossSellProductIds || [],
    linkedOptionGroups: product.linkedOptionGroups || [],
    saleStartsAt: product.saleStartsAt,
    saleEndsAt: product.saleEndsAt,
    isNewArrival: product.isNewArrival,
    arrivalDate: product.arrivalDate,
    firstPublishedAt: product.firstPublishedAt,
  };
}

export function previewBulkStock(targets: BulkStockTarget[]): BulkStockPreview {
  if (!Array.isArray(targets) || targets.length === 0) {
    throw Object.assign(new Error("Select at least one stock target."), { status: 400 });
  }

  const lines: BulkStockPreviewLine[] = [];

  for (const target of targets) {
    const product = getCmsProductById(target.productId);
    if (!product) {
      lines.push({
        productId: target.productId,
        productName: target.productId,
        variationId: target.variationId ?? null,
        sizeLabel: null,
        sku: null,
        before: null,
        after: null,
        mode: target.mode,
        value: target.value,
        error: "Product not found.",
      });
      continue;
    }

    const hasSizes = productHasSizeVariations(product.sizeVariations);
    const variationId = target.variationId?.trim() || null;

    if (hasSizes) {
      if (!variationId) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId: null,
          sizeLabel: null,
          sku: product.sku,
          before: null,
          after: null,
          mode: target.mode,
          value: target.value,
          error: "Select a size variation for this product.",
        });
        continue;
      }
      const live = listVariationsForProduct(product.id);
      const row = live.find((v) => v.id === variationId);
      if (!row) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId,
          sizeLabel: null,
          sku: null,
          before: null,
          after: null,
          mode: target.mode,
          value: target.value,
          error: "Variation not found.",
        });
        continue;
      }
      const after = computeAfter(row.stockQuantity, target.mode, target.value);
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: row.id,
        sizeLabel: row.sizeLabel,
        sku: row.sku,
        before: row.stockQuantity,
        after,
        mode: target.mode,
        value: target.value,
        error:
          after == null
            ? "Resulting stock must be a non-negative whole number."
            : undefined,
      });
      continue;
    }

    if (variationId) {
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId,
        sizeLabel: null,
        sku: product.sku,
        before: product.stockQuantity,
        after: null,
        mode: target.mode,
        value: target.value,
        error: "Product has no size variations.",
      });
      continue;
    }

    if (product.stockQuantity == null && target.mode === "adjust") {
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: null,
        sizeLabel: null,
        sku: product.sku,
        before: null,
        after: null,
        mode: target.mode,
        value: target.value,
        error: "Simple product stock is untracked; use set mode to begin tracking.",
      });
      continue;
    }

    const before = product.stockQuantity;
    const after =
      target.mode === "set"
        ? computeAfter(before, "set", target.value)
        : computeAfter(before ?? 0, "adjust", target.value);
    lines.push({
      productId: product.id,
      productName: product.name,
      variationId: null,
      sizeLabel: null,
      sku: product.sku,
      before,
      after,
      mode: target.mode,
      value: target.value,
      error:
        after == null
          ? "Resulting stock must be a non-negative whole number."
          : undefined,
    });
  }

  return {
    previewToken: previewTokenFor(lines),
    lines,
    applicableCount: lines.filter((l) => !l.error && l.after != null).length,
    errorCount: lines.filter((l) => l.error).length,
  };
}

export function applyBulkStock(
  targets: BulkStockTarget[],
  previewToken: string,
  actorId: string,
): BulkStockPreview {
  const preview = previewBulkStock(targets);
  if (preview.previewToken !== previewToken) {
    throw Object.assign(
      new Error("Stock preview is stale. Run preview again before applying."),
      { status: 409 },
    );
  }
  if (preview.applicableCount === 0) {
    throw Object.assign(new Error("No valid stock changes to apply."), { status: 400 });
  }

  withTransaction(() => {
    const db = getDb();
    const at = nowIso();
    for (const line of preview.lines) {
      if (line.error || line.after == null) continue;
      const product = getCmsProductById(line.productId);
      if (!product) continue;

      if (line.variationId) {
        const live = listVariationsForProduct(line.productId);
        // Guard: refuse if live stock drifted since preview.
        const current = live.find((v) => v.id === line.variationId);
        if (!current || current.stockQuantity !== line.before) {
          throw Object.assign(
            new Error(
              `Stock changed for ${product.name} since preview. Preview again.`,
            ),
            { status: 409 },
          );
        }
        const normalized = live.map((v) =>
          v.id === line.variationId ? { ...v, stockQuantity: line.after! } : v,
        );
        syncProductVariations(line.productId, normalized);
        const anyInStock = normalized.some((v) => v.enabled && v.stockQuantity > 0);
        db.prepare(
          `UPDATE cms_products SET
             available = ?, payload_json = ?, stock_quantity = NULL,
             stock_version = stock_version + 1, updated_at = ?
           WHERE id = ?`,
        ).run(
          anyInStock ? 1 : 0,
          JSON.stringify(
            payloadStockFields(product, {
              sizeVariations: normalized,
              stockQuantity: null,
              available: anyInStock,
              stockStatus: anyInStock ? "instock" : "outofstock",
            }),
          ),
          at,
          line.productId,
        );
      } else {
        if (product.stockQuantity !== line.before) {
          throw Object.assign(
            new Error(
              `Stock changed for ${product.name} since preview. Preview again.`,
            ),
            { status: 409 },
          );
        }
        const available = line.after > 0;
        db.prepare(
          `UPDATE cms_products SET
             available = ?, payload_json = ?, stock_quantity = ?,
             stock_version = stock_version + 1, updated_at = ?
           WHERE id = ?`,
        ).run(
          available ? 1 : 0,
          JSON.stringify(
            payloadStockFields(product, {
              sizeVariations: [],
              stockQuantity: line.after,
              available,
              stockStatus: available ? "instock" : "outofstock",
            }),
          ),
          line.after,
          at,
          line.productId,
        );
      }
    }
  });

  writeAudit({
    actorId,
    action: "product.bulk_stock",
    entityType: "product",
    entityId: "bulk",
    meta: {
      applicableCount: preview.applicableCount,
      targets: preview.lines
        .filter((l) => !l.error)
        .map((l) => ({
          productId: l.productId,
          variationId: l.variationId,
          before: l.before,
          after: l.after,
        })),
    },
  });

  return previewBulkStock(targets);
}
