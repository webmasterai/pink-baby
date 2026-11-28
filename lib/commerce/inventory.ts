/**
 * Atomic inventory sync + deduction.
 * Variation stock lives in cms_product_variations for conditional SQL updates.
 * Simple products use cms_products.stock_quantity when non-null (null = untracked).
 */
import { getDb, nowIso } from "@/lib/db";
import {
  normalizeSizeVariations,
  parseSizeVariantKey,
  productHasSizeVariations,
  type SizeVariation,
} from "@/lib/commerce/size-variations";

export type StockDeductionLine = {
  productId: string;
  variantKey: string;
  quantity: number;
  productName: string;
};

export type StockDeductionResult =
  | { ok: true; alreadyDeducted: boolean; detail: StockMovementDetail[] }
  | { ok: false; error: string };

export type StockMovementDetail = {
  productId: string;
  variationId: string | null;
  quantity: number;
  mode: "simple" | "variation" | "untracked";
};

type VariationRow = {
  id: string;
  product_id: string;
  sku: string;
  size_label: string;
  price_pkr: number;
  stock_quantity: number;
  enabled: number;
  sort_order: number;
};

/** Replace variation rows for a product to match CMS sizeVariations[]. */
export function syncProductVariations(
  productId: string,
  variations: SizeVariation[],
): void {
  const db = getDb();
  const at = nowIso();
  db.prepare(`DELETE FROM cms_product_variations WHERE product_id = ?`).run(productId);
  const insert = db.prepare(`
    INSERT INTO cms_product_variations
      (id, product_id, sku, size_label, price_pkr, stock_quantity, enabled, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  variations.forEach((v, index) => {
    insert.run(
      v.id,
      productId,
      v.sku,
      v.sizeLabel,
      v.price,
      v.stockQuantity,
      v.enabled ? 1 : 0,
      index,
      at,
    );
  });
}

export function listVariationsForProduct(productId: string): SizeVariation[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM cms_product_variations WHERE product_id = ? ORDER BY sort_order ASC, size_label ASC`,
    )
    .all(productId) as VariationRow[];
  return rows.map((r) => ({
    id: r.id,
    sku: r.sku,
    sizeLabel: r.size_label,
    price: r.price_pkr,
    stockQuantity: r.stock_quantity,
    enabled: Boolean(r.enabled),
  }));
}

/** Merge live table stock back into payload-shaped variations (keeps labels/prices from input). */
export function mergeLiveVariationStock(
  variations: SizeVariation[],
  productId: string,
): SizeVariation[] {
  if (!variations.length) return [];
  const live = new Map(listVariationsForProduct(productId).map((v) => [v.id, v]));
  return variations.map((v) => {
    const row = live.get(v.id);
    return row ? { ...v, stockQuantity: row.stockQuantity, enabled: row.enabled } : v;
  });
}

/**
 * Deduct stock for an order inside an open transaction.
 * Safe to retry: UNIQUE(order_id) on order_stock_deductions — second call no-ops.
 * Uses conditional UPDATE … WHERE stock_quantity >= qty (not stockVersion alone).
 */
export function deductStockForOrder(
  orderId: string,
  lines: StockDeductionLine[],
): StockDeductionResult {
  const db = getDb();
  const existing = db
    .prepare(`SELECT order_id FROM order_stock_deductions WHERE order_id = ?`)
    .get(orderId) as { order_id: string } | undefined;
  if (existing) {
    return { ok: true, alreadyDeducted: true, detail: [] };
  }

  const detail: StockMovementDetail[] = [];
  const at = nowIso();

  for (const line of lines) {
    const qty = Math.floor(line.quantity);
    if (!Number.isFinite(qty) || qty < 1) {
      return { ok: false, error: `Invalid quantity for ${line.productName}.` };
    }

    const product = db
      .prepare(
        `SELECT id, available, stock_quantity AS stockQuantity, payload_json AS payloadJson
         FROM cms_products WHERE id = ?`,
      )
      .get(line.productId) as
      | {
          id: string;
          available: number;
          stockQuantity: number | null;
          payloadJson: string;
        }
      | undefined;

    if (!product) {
      // Catalog snapshot / non-CMS product: no numeric stock row to decrement.
      detail.push({
        productId: line.productId,
        variationId: null,
        quantity: qty,
        mode: "untracked",
      });
      continue;
    }

    const payload = JSON.parse(product.payloadJson) as {
      sizeVariations?: unknown;
    };
    const variations = normalizeSizeVariations(payload.sizeVariations);
    const variationId = parseSizeVariantKey(line.variantKey);

    if (productHasSizeVariations(variations)) {
      if (!variationId) {
        return {
          ok: false,
          error: `Select a size for ${line.productName}.`,
        };
      }
      const updated = db
        .prepare(
          `UPDATE cms_product_variations
           SET stock_quantity = stock_quantity - ?, updated_at = ?
           WHERE id = ? AND product_id = ? AND enabled = 1 AND stock_quantity >= ?`,
        )
        .run(qty, at, variationId, line.productId, qty);
      if (updated.changes !== 1) {
        return {
          ok: false,
          error: `Insufficient stock for ${line.productName}.`,
        };
      }
      // Keep payload_json stock in sync for CMS/storefront reads that use payload.
      refreshProductPayloadStock(line.productId);
      detail.push({
        productId: line.productId,
        variationId,
        quantity: qty,
        mode: "variation",
      });
      continue;
    }

    // Simple product path
    if (product.stockQuantity == null) {
      if (!product.available) {
        return { ok: false, error: `${line.productName} is currently out of stock.` };
      }
      detail.push({
        productId: line.productId,
        variationId: null,
        quantity: qty,
        mode: "untracked",
      });
      continue;
    }

    const updated = db
      .prepare(
        `UPDATE cms_products
         SET stock_quantity = stock_quantity - ?,
             stock_version = stock_version + 1,
             available = CASE WHEN stock_quantity - ? <= 0 THEN 0 ELSE available END,
             updated_at = ?
         WHERE id = ? AND available = 1 AND stock_quantity IS NOT NULL AND stock_quantity >= ?`,
      )
      .run(qty, qty, at, line.productId, qty);
    if (updated.changes !== 1) {
      return {
        ok: false,
        error: `Insufficient stock for ${line.productName}.`,
      };
    }
    // Mirror stockStatus in payload when we hit zero
    const after = db
      .prepare(`SELECT stock_quantity AS q, available AS a, payload_json AS p FROM cms_products WHERE id = ?`)
      .get(line.productId) as { q: number | null; a: number; p: string };
    const nextPayload = JSON.parse(after.p) as Record<string, unknown>;
    nextPayload.stockQuantity = after.q;
    nextPayload.stockStatus = after.a ? "instock" : "outofstock";
    db.prepare(`UPDATE cms_products SET payload_json = ? WHERE id = ?`).run(
      JSON.stringify(nextPayload),
      line.productId,
    );

    detail.push({
      productId: line.productId,
      variationId: null,
      quantity: qty,
      mode: "simple",
    });
  }

  db.prepare(
    `INSERT INTO order_stock_deductions (order_id, detail_json, created_at) VALUES (?, ?, ?)`,
  ).run(orderId, JSON.stringify(detail), at);

  return { ok: true, alreadyDeducted: false, detail };
}

function refreshProductPayloadStock(productId: string): void {
  const db = getDb();
  const row = db
    .prepare(`SELECT payload_json AS p, available AS a FROM cms_products WHERE id = ?`)
    .get(productId) as { p: string; a: number } | undefined;
  if (!row) return;
  const payload = JSON.parse(row.p) as Record<string, unknown>;
  const live = listVariationsForProduct(productId);
  payload.sizeVariations = live;
  const anyInStock = live.some((v) => v.enabled && v.stockQuantity > 0);
  payload.stockStatus = anyInStock ? "instock" : "outofstock";
  db.prepare(
    `UPDATE cms_products
     SET payload_json = ?,
         available = ?,
         stock_version = stock_version + 1,
         updated_at = ?
     WHERE id = ?`,
  ).run(JSON.stringify(payload), anyInStock ? 1 : 0, nowIso(), productId);
}

export function orderStockAlreadyDeducted(orderId: string): boolean {
  const row = getDb()
    .prepare(`SELECT order_id FROM order_stock_deductions WHERE order_id = ?`)
    .get(orderId) as { order_id: string } | undefined;
  return Boolean(row);
}
