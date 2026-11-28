/**
 * PDP recommendation sections from explicit CMS IDs.
 * Related may fall back to shared category when relatedProductIds is empty.
 * Never invents upsell/cross-sell relationships.
 */
import type { Product } from "@/content/products-client";
import { hasValidPublicImage } from "@/lib/commerce/cart-recommendations";

export type PdpRecommendationLimits = {
  upsell?: number;
  crossSell?: number;
  related?: number;
};

function isEligibleRec(product: Product | null | undefined): product is Product {
  if (!product) return false;
  if (!product.available) return false;
  return hasValidPublicImage(product);
}

function pickByIds(
  ids: string[] | undefined,
  byId: Map<string, Product>,
  used: Set<string>,
  limit: number,
): Product[] {
  const out: Product[] = [];
  for (const id of ids || []) {
    if (out.length >= limit) break;
    if (!id || used.has(id)) continue;
    const candidate = byId.get(id);
    if (!isEligibleRec(candidate)) continue;
    used.add(id);
    out.push(candidate);
  }
  return out;
}

/**
 * Resolve PDP upsell / cross-sell / related with no duplicate cards across sections.
 */
export function resolvePdpRecommendations(
  product: Product,
  catalog: Product[],
  limits: PdpRecommendationLimits = {},
): {
  upsell: Product[];
  crossSell: Product[];
  related: Product[];
} {
  const upsellLimit = limits.upsell ?? 4;
  const crossLimit = limits.crossSell ?? 4;
  const relatedLimit = limits.related ?? 4;
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const used = new Set<string>([product.id]);

  const upsell = pickByIds(product.upsellProductIds, byId, used, upsellLimit);
  const crossSell = pickByIds(
    product.crossSellProductIds,
    byId,
    used,
    crossLimit,
  );

  let related: Product[] = [];
  if ((product.relatedProductIds || []).length > 0) {
    related = pickByIds(product.relatedProductIds, byId, used, relatedLimit);
  } else {
    related = catalog
      .filter(
        (p) =>
          !used.has(p.id) &&
          isEligibleRec(p) &&
          p.categorySlugs.some((s) => product.categorySlugs.includes(s)),
      )
      .slice(0, relatedLimit);
    for (const p of related) used.add(p.id);
  }

  return { upsell, crossSell, related };
}
