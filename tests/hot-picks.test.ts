import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Product } from "../content/products-client.ts";
import {
  buildProductFamilyKeys,
  pickFamilyRepresentative,
  selectHotPicksProducts,
} from "../lib/commerce/hot-picks.ts";
import {
  getSaleDestinationProducts,
  resetCmsCatalogCache,
} from "../content/products.ts";

function stub(
  partial: Partial<Product> &
    Pick<Product, "id" | "name" | "categorySlug" | "firstPublishedAt">,
): Product {
  return {
    slug: partial.slug ?? partial.id,
    categorySlugs: partial.categorySlugs ?? [partial.categorySlug],
    image: partial.image ?? `/img/${partial.id}.jpg`,
    imageAlt: "",
    images: [],
    shortDescription: "",
    description: "",
    ageSuitability: { kind: "unspecified" },
    featured: false,
    available: partial.available ?? true,
    sku: null,
    sourceUrl: "",
    pricing: {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
    attributes: [],
    stockStatus: "instock",
    sizeVariations: [],
    linkedOptionGroups: partial.linkedOptionGroups ?? [],
    isNewArrival: false,
    arrivalDate: null,
    importedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("product family keys", () => {
  it("unions linked capacity/colour/flow siblings across the pool", () => {
    const groups = [
      {
        axis: "flow" as const,
        label: "Flow",
        options: [
          { label: "Slow", slug: "teat-slow" },
          { label: "Medium", slug: "teat-medium" },
        ],
      },
    ];
    const products = [
      stub({
        id: "1",
        name: "Slow",
        slug: "teat-slow",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-20T00:00:00.000Z",
        linkedOptionGroups: groups,
      }),
      stub({
        id: "2",
        name: "Medium",
        slug: "teat-medium",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-19T00:00:00.000Z",
        linkedOptionGroups: [],
      }),
    ];
    const keys = buildProductFamilyKeys(products);
    assert.equal(keys.get("1"), keys.get("2"));
    assert.match(keys.get("1") || "", /^linked:/);
  });

  it("does not merge products that only share an image", () => {
    const products = [
      stub({
        id: "a",
        name: "A",
        categorySlug: "accessories",
        firstPublishedAt: "2026-11-20T00:00:00.000Z",
        image: "/same.jpg",
      }),
      stub({
        id: "b",
        name: "B",
        categorySlug: "accessories",
        firstPublishedAt: "2026-11-19T00:00:00.000Z",
        image: "/same.jpg",
      }),
    ];
    const keys = buildProductFamilyKeys(products);
    assert.notEqual(keys.get("a"), keys.get("b"));
  });
});

describe("pickFamilyRepresentative", () => {
  it("prefers newest available within the family order", () => {
    const members = [
      stub({
        id: "new-oos",
        name: "New OOS",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-20T00:00:00.000Z",
        available: false,
      }),
      stub({
        id: "avail",
        name: "Avail",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-19T00:00:00.000Z",
        available: true,
      }),
      stub({
        id: "older",
        name: "Older",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-18T00:00:00.000Z",
        available: true,
      }),
    ];
    assert.equal(pickFamilyRepresentative(members)?.id, "avail");
  });
});

describe("selectHotPicksProducts", () => {
  it("keeps linked family siblings to one slot and favours categories", () => {
    const groups = [
      {
        axis: "capacity" as const,
        label: "Capacity",
        options: [
          { label: "60", slug: "b60" },
          { label: "150", slug: "b150" },
        ],
      },
    ];
    const products = [
      stub({
        id: "b60",
        name: "Bottle 60",
        slug: "b60",
        categorySlug: "feeding-bottles",
        firstPublishedAt: "2026-11-20T00:00:00.000Z",
        linkedOptionGroups: groups,
      }),
      stub({
        id: "b150",
        name: "Bottle 150",
        slug: "b150",
        categorySlug: "feeding-bottles",
        firstPublishedAt: "2026-11-19T00:00:00.000Z",
        linkedOptionGroups: groups,
      }),
      stub({
        id: "teat",
        name: "Teat",
        categorySlug: "teats",
        firstPublishedAt: "2026-11-18T00:00:00.000Z",
      }),
      stub({
        id: "paci",
        name: "Paci",
        categorySlug: "pacifiers",
        firstPublishedAt: "2026-11-17T00:00:00.000Z",
      }),
      stub({
        id: "acc",
        name: "Acc",
        categorySlug: "accessories",
        firstPublishedAt: "2026-11-16T00:00:00.000Z",
      }),
      stub({
        id: "breast",
        name: "Breast",
        categorySlug: "breast-care",
        firstPublishedAt: "2026-11-15T00:00:00.000Z",
      }),
    ];

    const picks = selectHotPicksProducts(products, 4);
    assert.equal(picks.length, 4);
    assert.equal(picks.filter((p) => p.slug === "b60" || p.slug === "b150").length, 1);
    assert.equal(picks[0]?.id, "b60");
    assert.deepEqual(
      new Set(picks.map((p) => p.categorySlug)).size,
      4,
    );
  });

  it("is deterministic across repeated calls", () => {
    resetCmsCatalogCache();
    const sale = getSaleDestinationProducts();
    const a = selectHotPicksProducts(sale, 4).map((p) => p.id);
    const b = selectHotPicksProducts(sale, 4).map((p) => p.id);
    assert.deepEqual(a, b);
    assert.equal(a.length, Math.min(4, sale.length));
  });
});
