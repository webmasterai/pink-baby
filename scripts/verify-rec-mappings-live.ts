/**
 * Verify real CMS mappings survive reload and appear on storefront catalog helpers.
 */
import { ensureCmsReady } from "../lib/cms/runtime";
import { getCmsProductById } from "../lib/cms/products";
import { getProductById, getAllProducts } from "../content/products";
import { resolvePdpRecommendations } from "../lib/commerce/product-recommendations";
import {
  resolveCrossSellsForCart,
  resolveUpsellsForLine,
  type CartRecCatalogProduct,
} from "../lib/commerce/cart-recommendations";

ensureCmsReady();

const expected: Record<
  string,
  { upsell: string[]; cross: string[] }
> = {
  "wc-1846": { upsell: ["wc-3178"], cross: ["wc-1640", "wc-1641"] },
  "wc-1844": { upsell: ["wc-3186"], cross: ["wc-1640"] },
  "wc-3178": { upsell: [], cross: ["wc-1640", "wc-1641"] },
  "wc-3186": { upsell: [], cross: ["wc-1641"] },
  "wc-1668": { upsell: [], cross: ["wc-1669", "wc-1370"] },
};

const cmsChecks = [];
for (const [id, exp] of Object.entries(expected)) {
  const cms = getCmsProductById(id)!;
  const store = getProductById(id)!;
  const cmsOk =
    JSON.stringify(cms.upsellProductIds) === JSON.stringify(exp.upsell) &&
    JSON.stringify(cms.crossSellProductIds) === JSON.stringify(exp.cross);
  const storeOk =
    JSON.stringify(store.upsellProductIds || []) ===
      JSON.stringify(exp.upsell) &&
    JSON.stringify(store.crossSellProductIds || []) ===
      JSON.stringify(exp.cross);
  cmsChecks.push({
    id,
    name: cms.name,
    cmsOk,
    storeOk,
    upsell: cms.upsellProductIds,
    cross: cms.crossSellProductIds,
  });
  if (!cmsOk || !storeOk) {
    throw new Error(`Mismatch for ${id}`);
  }
}

const catalog = getAllProducts();
const sn101 = getProductById("wc-1846")!;
const pdp = resolvePdpRecommendations(sn101, catalog);
if (pdp.upsell[0]?.id !== "wc-3178") {
  throw new Error("PDP upsell missing glass SNG-121");
}
if (!pdp.crossSell.some((p) => p.id === "wc-1640")) {
  throw new Error("PDP cross-sell missing powder box");
}
if (pdp.related.some((p) => p.id === "wc-3178" || p.id === "wc-1640")) {
  throw new Error("Related duplicated upsell/cross card");
}

const byId = new Map<string, CartRecCatalogProduct>(
  catalog.map((p) => [
    p.id,
    {
      ...p,
      upsellProductIds: p.upsellProductIds || [],
      crossSellProductIds: p.crossSellProductIds || [],
    },
  ]),
);
const line = {
  productId: "wc-1846",
  product: byId.get("wc-1846")!,
  buyerBabyAge: { kind: "months" as const, months: 2 },
};
const ups = resolveUpsellsForLine(line, byId, new Set(["wc-1846"]));
const cross = resolveCrossSellsForCart([line], byId, 4);

console.log(
  JSON.stringify(
    {
      ok: true,
      cmsChecks,
      pdp: {
        upsell: pdp.upsell.map((p) => p.id),
        cross: pdp.crossSell.map((p) => p.id),
        related: pdp.related.map((p) => p.id),
      },
      cart: {
        upsell: ups.map((o) => o.product.id),
        cross: cross.map((o) => o.product.id),
      },
    },
    null,
    2,
  ),
);
