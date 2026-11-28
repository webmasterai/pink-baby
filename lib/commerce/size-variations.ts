/**
 * Size variation helpers — shared by CMS, storefront, cart, and checkout.
 * Empty sizeVariations means a simple product (legacy single SKU/price/stock).
 */

export type SizeVariation = {
  id: string;
  sku: string;
  sizeLabel: string;
  /** Unit price in PKR (whole rupees). */
  price: number;
  /**
   * Pre-discount compare-at price. When set and greater than `price`,
   * the variation is treated as already discounted (no stacking).
   */
  compareAtPrice?: number | null;
  stockQuantity: number;
  enabled: boolean;
};

export type SizeVariationInput = Partial<SizeVariation> & {
  sizeLabel?: string;
  sku?: string;
  price?: number | string | null;
  compareAtPrice?: number | string | null;
  stockQuantity?: number | string | null;
  enabled?: boolean;
  id?: string;
};

/** Cart/order line key prefix for size variations. */
export const SIZE_VARIANT_KEY_PREFIX = "sv:";

export function sizeVariantKey(variationId: string): string {
  return `${SIZE_VARIANT_KEY_PREFIX}${variationId}`;
}

export function parseSizeVariantKey(variantKey: string | undefined | null): string | null {
  if (!variantKey || !variantKey.startsWith(SIZE_VARIANT_KEY_PREFIX)) return null;
  const id = variantKey.slice(SIZE_VARIANT_KEY_PREFIX.length).trim();
  return id || null;
}

function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase();
}

function toNonNegInt(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function toPrice(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

/** Normalize/sanitize admin or payload variation rows. Drops invalid rows. */
export function normalizeSizeVariations(
  input: unknown,
  opts?: { generateId?: () => string },
): SizeVariation[] {
  if (!Array.isArray(input)) return [];
  const generateId = opts?.generateId ?? (() => `sv_${crypto.randomUUID().replace(/-/g, "")}`);
  const out: SizeVariation[] = [];
  const seenIds = new Set<string>();
  const seenSkus = new Set<string>();

  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as SizeVariationInput;
    const sizeLabel = String(row.sizeLabel ?? "").trim();
    const skuRaw = String(row.sku ?? "").trim();
    const price = toPrice(row.price);
    if (!sizeLabel || !skuRaw || price == null) continue;

    const sku = normalizeSku(skuRaw);
    if (seenSkus.has(sku)) continue;
    seenSkus.add(sku);

    let id = String(row.id ?? "").trim();
    if (!id || seenIds.has(id)) id = generateId();
    seenIds.add(id);

    const compareAtPrice = toPrice(row.compareAtPrice);
    out.push({
      id,
      sku,
      sizeLabel,
      price,
      compareAtPrice:
        compareAtPrice != null && compareAtPrice > price ? compareAtPrice : null,
      stockQuantity: toNonNegInt(row.stockQuantity, 0),
      enabled: row.enabled !== false,
    });
  }
  return out;
}

/** True when a variation already carries a discount (never stack). */
export function variationIsDiscounted(variation: SizeVariation): boolean {
  return (
    variation.compareAtPrice != null &&
    Number.isFinite(variation.compareAtPrice) &&
    variation.compareAtPrice > variation.price
  );
}

export function productHasSizeVariations(
  variations: SizeVariation[] | undefined | null,
): boolean {
  return Array.isArray(variations) && variations.length > 0;
}

export function findSizeVariation(
  variations: SizeVariation[] | undefined | null,
  variationId: string | null | undefined,
): SizeVariation | null {
  if (!variationId || !productHasSizeVariations(variations)) return null;
  return variations!.find((v) => v.id === variationId) ?? null;
}

export function isVariationPurchasable(v: SizeVariation | null | undefined): boolean {
  return Boolean(v && v.enabled && v.stockQuantity > 0 && v.price >= 0);
}

/** Product-level availability when variations exist. */
export function availableFromSizeVariations(variations: SizeVariation[]): boolean {
  return variations.some(isVariationPurchasable);
}

export function stockStatusFromSizeVariations(variations: SizeVariation[]): string {
  return availableFromSizeVariations(variations) ? "instock" : "outofstock";
}

export function assertUniqueVariationSkus(
  variations: SizeVariation[],
  productSku: string | null,
): void {
  const skus = new Set<string>();
  if (productSku?.trim()) skus.add(normalizeSku(productSku));
  for (const v of variations) {
    const sku = normalizeSku(v.sku);
    if (skus.has(sku)) {
      throw Object.assign(new Error(`Duplicate SKU "${v.sku}".`), { status: 400 });
    }
    skus.add(sku);
  }
}

/** Lowest enabled in-stock variation price, else lowest enabled price, else null. */
export function minVariationPrice(variations: SizeVariation[]): number | null {
  if (!variations.length) return null;
  const purchasable = variations.filter(isVariationPurchasable);
  const pool = purchasable.length ? purchasable : variations.filter((v) => v.enabled);
  if (!pool.length) return null;
  return Math.min(...pool.map((v) => v.price));
}

export function parseOptionalStockQuantity(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}
