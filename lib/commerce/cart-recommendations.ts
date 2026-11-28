/**
 * Cart upsell / cross-sell helpers.
 * Only uses explicitly configured CMS IDs — never invents relationships.
 */
import type { Product } from "@/content/products-client";
import type { AgeSuitability } from "@/lib/baby-age";
import { productSuitableForAgeMonths } from "@/lib/baby-age";
import type { CartBuyerBabyAge } from "@/lib/cart-buyer-age";
import type { LinkedOptionGroup } from "@/lib/commerce/linked-options";

const BOTTLE_SLUGS = new Set(["feeding-bottles"]);
const TEAT_SLUGS = new Set(["teats"]);

export type CartRecCatalogProduct = Pick<
  Product,
  | "id"
  | "slug"
  | "name"
  | "image"
  | "imageAlt"
  | "available"
  | "sku"
  | "pricing"
  | "sizeVariations"
  | "linkedOptionGroups"
  | "categorySlugs"
  | "ageSuitability"
  | "stockQuantity"
  | "attributes"
> & {
  upsellProductIds?: string[];
  crossSellProductIds?: string[];
};

export function hasValidPublicImage(
  product: Pick<CartRecCatalogProduct, "image">,
): boolean {
  const src = (product.image || "").trim();
  if (!src) return false;
  if (src.startsWith("data:")) return false;
  return true;
}

export function isPublishedAvailableRec(
  product: CartRecCatalogProduct | null | undefined,
): product is CartRecCatalogProduct {
  if (!product) return false;
  if (!product.available) return false;
  if (!hasValidPublicImage(product)) return false;
  return true;
}

function categorySet(product: CartRecCatalogProduct): Set<string> {
  return new Set(product.categorySlugs || []);
}

export function isBottleCategory(product: CartRecCatalogProduct): boolean {
  const cats = categorySet(product);
  for (const s of BOTTLE_SLUGS) if (cats.has(s)) return true;
  return [...cats].some((s) => s.includes("bottle"));
}

export function isTeatCategory(product: CartRecCatalogProduct): boolean {
  const cats = categorySet(product);
  for (const s of TEAT_SLUGS) if (cats.has(s)) return true;
  return [...cats].some((s) => s.includes("teat") || s.includes("nipple"));
}

/** True when bottle↔teat pairing needs verified linked-option compatibility. */
export function requiresBottleTeatCompatibility(
  a: CartRecCatalogProduct,
  b: CartRecCatalogProduct,
): boolean {
  return (
    (isBottleCategory(a) && isTeatCategory(b)) ||
    (isTeatCategory(a) && isBottleCategory(b))
  );
}

function linkedSlugs(groups: LinkedOptionGroup[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const g of groups || []) {
    for (const opt of g.options || []) {
      const slug = (opt.slug || "").trim().toLowerCase();
      if (slug) out.add(slug);
    }
  }
  return out;
}

/**
 * Verified compatibility: either product's linkedOptionGroups references the
 * other's slug. Category alone is never enough.
 */
export function areLinkedCompatible(
  a: CartRecCatalogProduct,
  b: CartRecCatalogProduct,
): boolean {
  const aSlug = a.slug.toLowerCase();
  const bSlug = b.slug.toLowerCase();
  if (linkedSlugs(a.linkedOptionGroups).has(bSlug)) return true;
  if (linkedSlugs(b.linkedOptionGroups).has(aSlug)) return true;
  return false;
}

export function respectsRecipientAge(
  suitability: AgeSuitability,
  buyerBabyAge: CartBuyerBabyAge | undefined,
): boolean {
  if (!buyerBabyAge || buyerBabyAge.kind !== "months") return true;
  // Unspecified age data → do not filter out (no invented suitability).
  if (suitability.kind === "unspecified") return true;
  return productSuitableForAgeMonths(suitability, buyerBabyAge.months);
}

export type CartLineRecContext = {
  productId: string;
  product: CartRecCatalogProduct;
  buyerBabyAge?: CartBuyerBabyAge;
};

export type UpsellOffer = {
  sourceProductId: string;
  product: CartRecCatalogProduct;
  /** Signed PKR delta when both unit prices are known; null if not calculable. */
  priceDeltaPkr: number | null;
};

export type CrossSellOffer = {
  /** Cart line product this complement is associated with. */
  sourceProductId: string;
  product: CartRecCatalogProduct;
};

function unitPrice(product: CartRecCatalogProduct): number | null {
  const p = product.pricing?.price;
  return p != null && Number.isFinite(p) ? p : null;
}

/**
 * Upsell alternatives for a single cart line from explicit upsellProductIds.
 */
export function resolveUpsellsForLine(
  line: CartLineRecContext,
  catalogById: Map<string, CartRecCatalogProduct>,
  cartProductIds: Set<string>,
): UpsellOffer[] {
  const ids = line.product.upsellProductIds || [];
  const sourcePrice = unitPrice(line.product);
  const out: UpsellOffer[] = [];
  const seen = new Set<string>();

  for (const id of ids) {
    if (!id || id === line.productId || seen.has(id)) continue;
    // Alternatives already in cart as another product are skipped.
    if (cartProductIds.has(id) && id !== line.productId) continue;
    const candidate = catalogById.get(id);
    if (!isPublishedAvailableRec(candidate)) continue;
    if (!respectsRecipientAge(candidate.ageSuitability, line.buyerBabyAge)) {
      continue;
    }
    seen.add(id);
    const candPrice = unitPrice(candidate);
    const priceDeltaPkr =
      sourcePrice != null && candPrice != null ? candPrice - sourcePrice : null;
    out.push({
      sourceProductId: line.productId,
      product: candidate,
      priceDeltaPkr,
    });
  }
  return out;
}

/**
 * Cross-sell complements across cart lines. Max `limit` unique products.
 * Bottle/teat pairs require linkedOptionGroups verification.
 */
export function resolveCrossSellsForCart(
  lines: CartLineRecContext[],
  catalogById: Map<string, CartRecCatalogProduct>,
  limit = 4,
): CrossSellOffer[] {
  const cartIds = new Set(lines.map((l) => l.productId));
  const out: CrossSellOffer[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const ids = line.product.crossSellProductIds || [];
    for (const id of ids) {
      if (out.length >= limit) return out;
      if (!id || cartIds.has(id) || seen.has(id)) continue;
      const candidate = catalogById.get(id);
      if (!isPublishedAvailableRec(candidate)) continue;
      if (!respectsRecipientAge(candidate.ageSuitability, line.buyerBabyAge)) {
        continue;
      }
      if (requiresBottleTeatCompatibility(line.product, candidate)) {
        if (!areLinkedCompatible(line.product, candidate)) continue;
      }
      seen.add(id);
      out.push({ sourceProductId: line.productId, product: candidate });
    }
  }
  return out;
}

/** Max purchasable qty for a product/variation (client-side stock respect). */
export function maxPurchasableQty(
  product: CartRecCatalogProduct,
  variantId?: string | null,
): number {
  if (variantId && (product.sizeVariations?.length || 0) > 0) {
    const v = product.sizeVariations.find((x) => x.id === variantId);
    if (!v || !v.enabled) return 0;
    return Math.min(99, Math.max(0, v.stockQuantity));
  }
  if ((product.sizeVariations?.length || 0) > 0) {
    // Variable product without a chosen size cannot be purchased.
    return 0;
  }
  if (product.stockQuantity != null && Number.isFinite(product.stockQuantity)) {
    return Math.min(99, Math.max(0, Math.floor(product.stockQuantity)));
  }
  return product.available ? 99 : 0;
}
