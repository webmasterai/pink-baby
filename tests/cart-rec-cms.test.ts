import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeProductIdList } from "../lib/cms/products.ts";
import {
  applyCartRecFixture,
  CART_REC_FIXTURE,
} from "../lib/commerce/cart-rec-fixture.ts";
import {
  resolveCrossSellsForCart,
  resolveUpsellsForLine,
  type CartRecCatalogProduct,
} from "../lib/commerce/cart-recommendations.ts";

function stub(
  partial: Partial<CartRecCatalogProduct> & { id: string; slug: string },
): CartRecCatalogProduct {
  return {
    name: partial.name || partial.slug,
    image: partial.image || `/images/${partial.slug}.jpg`,
    imageAlt: "",
    available: partial.available ?? true,
    sku: null,
    pricing: partial.pricing ?? {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
    sizeVariations: [],
    linkedOptionGroups: [],
    categorySlugs: partial.categorySlugs || ["accessories"],
    ageSuitability: partial.ageSuitability || { kind: "all_ages" },
    stockQuantity: null,
    attributes: [],
    upsellProductIds: partial.upsellProductIds || [],
    crossSellProductIds: partial.crossSellProductIds || [],
    ...partial,
  };
}

describe("normalizeProductIdList (CMS relation fields)", () => {
  it("dedupes, trims, and drops empties — never invents IDs", () => {
    assert.deepEqual(normalizeProductIdList([" a ", "a", "", "b"]), ["a", "b"]);
    assert.deepEqual(normalizeProductIdList(null), []);
    assert.deepEqual(normalizeProductIdList(undefined), []);
  });
});

describe("isolated cart rec fixture", () => {
  it("overlays mappings without mutating the source catalog array entries until mapped", () => {
    const catalog = [
      stub({
        id: CART_REC_FIXTURE.sourceBottleId,
        slug: CART_REC_FIXTURE.sourceBottleSlug,
        name: "SN-101",
        categorySlugs: ["feeding-bottles"],
        pricing: {
          currency: "PKR",
          price: 990,
          regularPrice: 990,
          salePrice: null,
          onSale: false,
        },
      }),
      stub({
        id: CART_REC_FIXTURE.upsellGlassId,
        slug: CART_REC_FIXTURE.upsellGlassSlug,
        name: "SNG-121",
        categorySlugs: ["feeding-bottles", "glass-bottles"],
        pricing: {
          currency: "PKR",
          price: 1150,
          regularPrice: 1150,
          salePrice: null,
          onSale: false,
        },
      }),
      stub({
        id: CART_REC_FIXTURE.crossMilkBoxId,
        slug: "milk-box",
        name: "Milk box",
        categorySlugs: ["accessories"],
        pricing: {
          currency: "PKR",
          price: 995,
          regularPrice: 995,
          salePrice: null,
          onSale: false,
        },
      }),
      stub({
        id: CART_REC_FIXTURE.crossBreastShieldId,
        slug: "breast-shield",
        name: "Breast shield",
        categorySlugs: ["breast-care"],
        pricing: {
          currency: "PKR",
          price: 850,
          regularPrice: 850,
          salePrice: null,
          onSale: false,
        },
      }),
      stub({
        id: CART_REC_FIXTURE.sourcePacifierId,
        slug: CART_REC_FIXTURE.sourcePacifierSlug,
        name: "Pacifier",
        categorySlugs: ["pacifiers"],
        pricing: {
          currency: "PKR",
          price: 1510,
          regularPrice: 1510,
          salePrice: null,
          onSale: false,
        },
      }),
      stub({
        id: CART_REC_FIXTURE.crossFruitFeederId,
        slug: "fruit-feeder",
        name: "Fruit feeder",
        categorySlugs: ["accessories"],
        pricing: {
          currency: "PKR",
          price: 1300,
          regularPrice: 1300,
          salePrice: null,
          onSale: false,
        },
      }),
    ];

    const overlaid = applyCartRecFixture(catalog);
    assert.equal(catalog[0]!.upsellProductIds.length, 0);

    const bottle = overlaid.find((p) => p.id === CART_REC_FIXTURE.sourceBottleId)!;
    assert.deepEqual(bottle.upsellProductIds, [CART_REC_FIXTURE.upsellGlassId]);

    const byId = new Map(overlaid.map((p) => [p.id, p]));
    const upsells = resolveUpsellsForLine(
      { productId: bottle.id, product: bottle },
      byId,
      new Set([bottle.id]),
    );
    assert.equal(upsells.length, 1);
    assert.equal(upsells[0]!.product.id, CART_REC_FIXTURE.upsellGlassId);
    assert.equal(upsells[0]!.priceDeltaPkr, 160);

    const cross = resolveCrossSellsForCart(
      [
        { productId: bottle.id, product: bottle },
        {
          productId: CART_REC_FIXTURE.sourcePacifierId,
          product: overlaid.find(
            (p) => p.id === CART_REC_FIXTURE.sourcePacifierId,
          )!,
        },
      ],
      byId,
      4,
    );
    assert.equal(cross.length, 3);
  });
});
