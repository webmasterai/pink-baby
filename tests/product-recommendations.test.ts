import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Product } from "../content/products-client.ts";
import { resolvePdpRecommendations } from "../lib/commerce/product-recommendations.ts";

function product(partial: Partial<Product> & Pick<Product, "id" | "name">): Product {
  return {
    slug: partial.slug || partial.id,
    categorySlug: "feeding-bottles",
    categorySlugs: partial.categorySlugs || ["feeding-bottles"],
    image: partial.image ?? `/images/${partial.id}.jpg`,
    imageAlt: partial.name,
    images: [],
    shortDescription: "",
    description: "",
    ageSuitability: { kind: "unspecified" },
    featured: false,
    available: partial.available ?? true,
    sku: null,
    sourceUrl: "",
    pricing: null,
    attributes: [],
    stockStatus: "instock",
    sizeVariations: [],
    linkedOptionGroups: [],
    relatedProductIds: partial.relatedProductIds || [],
    upsellProductIds: partial.upsellProductIds || [],
    crossSellProductIds: partial.crossSellProductIds || [],
    stockQuantity: null,
    importedAt: "",
    ...partial,
  };
}

describe("resolvePdpRecommendations", () => {
  const a = product({ id: "a", name: "A", upsellProductIds: ["b"], crossSellProductIds: ["c"] });
  const b = product({ id: "b", name: "B Upsell" });
  const c = product({ id: "c", name: "C Cross" });
  const d = product({ id: "d", name: "D Related same cat" });
  const e = product({
    id: "e",
    name: "E other cat",
    categorySlugs: ["teats"],
    categorySlug: "teats",
  });
  const oos = product({ id: "oos", name: "OOS", available: false });
  const catalog = [a, b, c, d, e, oos];

  it("resolves upsell and cross-sell from explicit IDs and hides unavailable", () => {
    const withBad = product({
      id: "a2",
      name: "A2",
      upsellProductIds: ["b", "oos", "missing"],
      crossSellProductIds: ["c"],
    });
    const res = resolvePdpRecommendations(withBad, catalog);
    assert.deepEqual(
      res.upsell.map((p) => p.id),
      ["b"],
    );
    assert.deepEqual(
      res.crossSell.map((p) => p.id),
      ["c"],
    );
  });

  it("dedupes cards across sections and category-fallback related", () => {
    const res = resolvePdpRecommendations(a, catalog);
    assert.deepEqual(
      res.upsell.map((p) => p.id),
      ["b"],
    );
    assert.deepEqual(
      res.crossSell.map((p) => p.id),
      ["c"],
    );
    assert.deepEqual(
      res.related.map((p) => p.id),
      ["d"],
    );
    const ids = [...res.upsell, ...res.crossSell, ...res.related].map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("uses explicit related IDs when configured", () => {
    const src = product({
      id: "src",
      name: "Src",
      relatedProductIds: ["e"],
      upsellProductIds: ["b"],
    });
    const res = resolvePdpRecommendations(src, catalog);
    assert.deepEqual(
      res.related.map((p) => p.id),
      ["e"],
    );
  });

  it("hides empty recommendation sections by returning empty arrays", () => {
    const lonely = product({ id: "lonely", name: "Lonely", categorySlugs: ["unique-cat"] });
    const res = resolvePdpRecommendations(lonely, [lonely]);
    assert.deepEqual(res.upsell, []);
    assert.deepEqual(res.crossSell, []);
    assert.deepEqual(res.related, []);
  });
});
