import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AgeSuitability } from "@/lib/baby-age";
import {
  areLinkedCompatible,
  hasValidPublicImage,
  isPublishedAvailableRec,
  maxPurchasableQty,
  requiresBottleTeatCompatibility,
  resolveCrossSellsForCart,
  resolveUpsellsForLine,
  respectsRecipientAge,
  type CartRecCatalogProduct,
} from "@/lib/commerce/cart-recommendations";

function product(
  partial: Partial<CartRecCatalogProduct> & { id: string; slug: string },
): CartRecCatalogProduct {
  return {
    name: partial.name || partial.slug,
    image: partial.image ?? `/images/products/${partial.slug}.jpg`,
    imageAlt: partial.imageAlt || partial.name || partial.slug,
    available: partial.available ?? true,
    sku: partial.sku ?? null,
    pricing: partial.pricing ?? {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
    sizeVariations: partial.sizeVariations ?? [],
    linkedOptionGroups: partial.linkedOptionGroups ?? [],
    categorySlugs: partial.categorySlugs ?? ["accessories"],
    ageSuitability: partial.ageSuitability ?? ({ kind: "all_ages" } as AgeSuitability),
    stockQuantity: partial.stockQuantity ?? null,
    attributes: partial.attributes ?? [],
    upsellProductIds: partial.upsellProductIds ?? [],
    crossSellProductIds: partial.crossSellProductIds ?? [],
    ...partial,
  };
}

describe("cart recommendations (isolated mappings)", () => {
  it("requires a non-empty public image", () => {
    assert.equal(hasValidPublicImage({ image: "/images/x.jpg" }), true);
    assert.equal(hasValidPublicImage({ image: "" }), false);
    assert.equal(hasValidPublicImage({ image: "data:image/png;base64,xx" }), false);
  });

  it("resolves upsell alternatives with accurate price delta", () => {
    const base = product({
      id: "base",
      slug: "base-bottle",
      pricing: {
        currency: "PKR",
        price: 1000,
        regularPrice: 1000,
        salePrice: null,
        onSale: false,
      },
      upsellProductIds: ["up-a", "missing", "up-a", "in-cart"],
    });
    const upA = product({
      id: "up-a",
      slug: "upgrade-a",
      pricing: {
        currency: "PKR",
        price: 1500,
        regularPrice: 1500,
        salePrice: null,
        onSale: false,
      },
    });
    const inCart = product({ id: "in-cart", slug: "already" });
    const catalog = new Map([
      [base.id, base],
      [upA.id, upA],
      [inCart.id, inCart],
    ]);
    const offers = resolveUpsellsForLine(
      { productId: "base", product: base },
      catalog,
      new Set(["base", "in-cart"]),
    );
    assert.equal(offers.length, 1);
    assert.equal(offers[0]!.product.id, "up-a");
    assert.equal(offers[0]!.priceDeltaPkr, 500);
  });

  it("cross-sell dedupes, excludes cart items, and hides when empty", () => {
    const a = product({
      id: "a",
      slug: "a",
      crossSellProductIds: ["x1", "x2", "x1"],
    });
    const b = product({
      id: "b",
      slug: "b",
      crossSellProductIds: ["x2", "x3", "a"],
    });
    const x1 = product({ id: "x1", slug: "x1" });
    const x2 = product({ id: "x2", slug: "x2", available: false });
    const x3 = product({ id: "x3", slug: "x3" });
    const catalog = new Map([
      [a.id, a],
      [b.id, b],
      [x1.id, x1],
      [x2.id, x2],
      [x3.id, x3],
    ]);
    const offers = resolveCrossSellsForCart(
      [
        { productId: "a", product: a },
        { productId: "b", product: b },
      ],
      catalog,
      4,
    );
    assert.deepEqual(
      offers.map((o) => o.product.id),
      ["x1", "x3"],
    );
    assert.equal(
      resolveCrossSellsForCart([{ productId: "a", product: a }], new Map([["a", a]])).length,
      0,
    );
  });

  it("requires linked options for bottle/teat cross-sell, not category alone", () => {
    const bottle = product({
      id: "bottle",
      slug: "glass-bottle",
      categorySlugs: ["feeding-bottles"],
      crossSellProductIds: ["teat-ok", "teat-no"],
      linkedOptionGroups: [
        {
          axis: "flow",
          label: "Flow",
          options: [
            { label: "Slow", slug: "glass-bottle" },
            { label: "Medium", slug: "teat-ok" },
          ],
        },
      ],
    });
    const teatOk = product({
      id: "teat-ok",
      slug: "teat-ok",
      categorySlugs: ["teats"],
    });
    const teatNo = product({
      id: "teat-no",
      slug: "teat-no",
      categorySlugs: ["teats"],
    });
    assert.equal(requiresBottleTeatCompatibility(bottle, teatOk), true);
    assert.equal(areLinkedCompatible(bottle, teatOk), true);
    assert.equal(areLinkedCompatible(bottle, teatNo), false);

    const catalog = new Map([
      [bottle.id, bottle],
      [teatOk.id, teatOk],
      [teatNo.id, teatNo],
    ]);
    const offers = resolveCrossSellsForCart(
      [{ productId: "bottle", product: bottle }],
      catalog,
      4,
    );
    assert.deepEqual(
      offers.map((o) => o.product.id),
      ["teat-ok"],
    );
  });

  it("respects explicit age suitability when recipient age is known", () => {
    const range: AgeSuitability = {
      kind: "range",
      minMonths: 0,
      maxMonths: 3,
    };
    assert.equal(
      respectsRecipientAge(range, { kind: "months", months: 2 }),
      true,
    );
    assert.equal(
      respectsRecipientAge(range, { kind: "months", months: 9 }),
      false,
    );
    assert.equal(
      respectsRecipientAge(range, { kind: "gift_or_unsure" }),
      true,
    );
  });

  it("caps quantity by live stock and blocks variable without size", () => {
    const simple = product({
      id: "s",
      slug: "s",
      stockQuantity: 4,
    });
    assert.equal(maxPurchasableQty(simple), 4);
    const variable = product({
      id: "v",
      slug: "v",
      sizeVariations: [
        {
          id: "sz1",
          sku: "V-S",
          sizeLabel: "S",
          price: 100,
          stockQuantity: 2,
          enabled: true,
        },
      ],
    });
    assert.equal(maxPurchasableQty(variable), 0);
    assert.equal(maxPurchasableQty(variable, "sz1"), 2);
    assert.equal(isPublishedAvailableRec(null), false);
  });
});
