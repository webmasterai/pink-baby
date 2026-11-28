/**
 * Isolated cart recommendation fixtures for local verification only.
 * Does not write CMS / catalog relationships. Overlay IDs onto a catalog copy.
 *
 * Activate via cart URL `?recFixture=1` (never auto-applied in production CMS).
 */
import type { CartRecCatalogProduct } from "@/lib/commerce/cart-recommendations";

/** Real published product IDs used only for overlay demos. */
export const CART_REC_FIXTURE = {
  /** PP Standard Neck Bottle SN-101 (60 ml) */
  sourceBottleId: "wc-1846",
  sourceBottleSlug: "pp-standard-neck-bottle-sn-101",
  /**
   * Glass SNG-121 (60 ml) — same capacity ladder evidence via linked groups
   * on each product; material alternative. Not “larger is better”.
   */
  upsellGlassId: "wc-3178",
  upsellGlassSlug: "ultra-wide-neck-glass-feeding-bottle-wn-121-copy",
  /** Complementary accessories (not bottle↔teat). */
  crossMilkBoxId: "wc-1640",
  crossBreastShieldId: "wc-1669",
  /** Pacifier source for a second cross-sell association. */
  sourcePacifierId: "wc-1843",
  sourcePacifierSlug: "baby-orthodontic-pacifer-a-214",
  crossFruitFeederId: "wc-1654",
} as const;

/**
 * Returns a new catalog array with fixture upsell/crossSell IDs overlaid.
 * Original CMS values for other products are left unchanged.
 */
export function applyCartRecFixture(
  catalog: CartRecCatalogProduct[],
): CartRecCatalogProduct[] {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const required = [
    CART_REC_FIXTURE.sourceBottleId,
    CART_REC_FIXTURE.upsellGlassId,
    CART_REC_FIXTURE.crossMilkBoxId,
    CART_REC_FIXTURE.crossBreastShieldId,
    CART_REC_FIXTURE.sourcePacifierId,
    CART_REC_FIXTURE.crossFruitFeederId,
  ];
  for (const id of required) {
    if (!byId.has(id)) {
      throw new Error(
        `Cart rec fixture missing published product ${id}. Re-seed CMS or update fixture.`,
      );
    }
  }

  return catalog.map((p) => {
    if (p.id === CART_REC_FIXTURE.sourceBottleId) {
      return {
        ...p,
        upsellProductIds: [CART_REC_FIXTURE.upsellGlassId],
        crossSellProductIds: [
          CART_REC_FIXTURE.crossMilkBoxId,
          CART_REC_FIXTURE.crossBreastShieldId,
        ],
      };
    }
    if (p.id === CART_REC_FIXTURE.sourcePacifierId) {
      return {
        ...p,
        upsellProductIds: [],
        crossSellProductIds: [CART_REC_FIXTURE.crossFruitFeederId],
      };
    }
    return p;
  });
}
