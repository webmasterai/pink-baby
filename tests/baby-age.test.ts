import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  extractVerifiedAgeFromText,
  formatAgeSuitabilityLabel,
  formatAgeSuitabilitySentence,
  normalizeAgeSuitability,
  parseAgeMonthsParam,
  productSuitableForAgeMonths,
  resolveProductAgeSuitability,
} from "../lib/baby-age";
import { filterSortPaginate } from "../lib/catalog-query";
import type { Product } from "../content/products-client";

function stubProduct(
  partial: Partial<Product> & Pick<Product, "id" | "name" | "ageSuitability">,
): Product {
  return {
    slug: partial.id,
    categorySlug: "feeding",
    categorySlugs: ["feeding"],
    image: "/x.jpg",
    imageAlt: "",
    images: [],
    shortDescription: "",
    description: "",
    featured: false,
    available: true,
    sku: null,
    sourceUrl: "",
    pricing: {
      currency: "PKR",
      price: 100,
      regularPrice: 100,
      salePrice: null,
      onSale: false,
    },
    attributes: [],
    stockStatus: "instock",
    importedAt: "",
    ...partial,
  };
}

describe("baby age suitability", () => {
  it("keeps unspecified distinct from all ages", () => {
    assert.deepEqual(normalizeAgeSuitability({}), { kind: "unspecified" });
    assert.deepEqual(normalizeAgeSuitability({ ageAllAges: true }), {
      kind: "all_ages",
    });
  });

  it("does not treat bottle capacity ml as age", () => {
    const suitability = extractVerifiedAgeFromText({
      name: "Wide Neck Bottle 240 ml",
      description: "Capacity: 240 ml. BPA free.",
    });
    assert.equal(suitability.kind, "unspecified");
  });

  it("extracts verified month ranges and open-ended labels", () => {
    const range = extractVerifiedAgeFromText({
      description: "Suitable for 0-3 months",
    });
    assert.deepEqual(range, { kind: "range", minMonths: 0, maxMonths: 3 });

    const open = extractVerifiedAgeFromText({
      name: "Medium Flow Teat 6M+",
      description: "Medium flow teat for 6M+",
    });
    assert.deepEqual(open, { kind: "range", minMonths: 6, maxMonths: null });

    const plusAbove = extractVerifiedAgeFromText({
      description: "VARIABLE FLOW WIDE NECK TEATS 9 MONTHS + ABOVE",
    });
    assert.deepEqual(plusAbove, {
      kind: "range",
      minMonths: 9,
      maxMonths: null,
    });
  });

  it("matches exact completed months with inclusive min/max bounds", () => {
    const product09 = { kind: "range" as const, minMonths: 0, maxMonths: 9 };
    const product3plus = {
      kind: "range" as const,
      minMonths: 3,
      maxMonths: null,
    };

    // 0–9 product: suitable at 0, 6, 9 — not at 10 or for a 12-month-old
    assert.equal(productSuitableForAgeMonths(product09, 0), true);
    assert.equal(productSuitableForAgeMonths(product09, 6), true);
    assert.equal(productSuitableForAgeMonths(product09, 9), true);
    assert.equal(productSuitableForAgeMonths(product09, 10), false);
    assert.equal(productSuitableForAgeMonths(product09, 12), false);

    // 3M+: not for newborn/0–2; yes from 3 onward
    assert.equal(productSuitableForAgeMonths(product3plus, 0), false);
    assert.equal(productSuitableForAgeMonths(product3plus, 2), false);
    assert.equal(productSuitableForAgeMonths(product3plus, 3), true);
    assert.equal(productSuitableForAgeMonths(product3plus, 12), true);

    assert.equal(
      productSuitableForAgeMonths({ kind: "unspecified" }, 6),
      false,
    );
    assert.equal(productSuitableForAgeMonths({ kind: "all_ages" }, 6), true);
  });

  it("formats customer-friendly suitability labels", () => {
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 0,
        maxMonths: null,
      }),
      "From birth",
    );
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 3,
        maxMonths: null,
      }),
      "For babies 3 months and older",
    );
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 6,
        maxMonths: null,
      }),
      "For babies 6 months and older",
    );
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 9,
        maxMonths: null,
      }),
      "For babies 9 months and older",
    );
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 6,
        maxMonths: 12,
      }),
      "For babies aged 6–12 months",
    );
    // Open-ended must not invent an upper bound.
    assert.equal(
      formatAgeSuitabilityLabel({
        kind: "range",
        minMonths: 3,
        maxMonths: null,
      })?.includes("3–6"),
      false,
    );

    assert.equal(
      formatAgeSuitabilitySentence({
        kind: "range",
        minMonths: 3,
        maxMonths: null,
      }),
      "Suitable for babies 3 months and older.",
    );
    assert.equal(
      formatAgeSuitabilitySentence({
        kind: "range",
        minMonths: 0,
        maxMonths: null,
      }),
      "Suitable from birth.",
    );
    assert.equal(formatAgeSuitabilitySentence({ kind: "unspecified" }), null);
  });

  it("ignores invalid URL age params", () => {
    assert.equal(parseAgeMonthsParam("nope"), null);
    assert.equal(parseAgeMonthsParam("0-3"), null);
    assert.equal(parseAgeMonthsParam("6"), 6);
    assert.equal(parseAgeMonthsParam("99"), null);
  });

  it("filters listings with shared catalog query helper", () => {
    const products = [
      stubProduct({
        id: "a",
        name: "0–9 bottle",
        ageSuitability: { kind: "range", minMonths: 0, maxMonths: 9 },
      }),
      stubProduct({
        id: "b",
        name: "Unknown age",
        ageSuitability: { kind: "unspecified" },
      }),
      stubProduct({
        id: "c",
        name: "All ages toy",
        ageSuitability: { kind: "all_ages" },
      }),
      stubProduct({
        id: "d",
        name: "3M+ bottle",
        ageSuitability: { kind: "range", minMonths: 3, maxMonths: null },
      }),
    ];
    const atSix = filterSortPaginate(products, {
      ageMonths: 6,
      pageSize: 24,
    });
    assert.deepEqual(
      atSix.items.map((p) => p.id).sort(),
      ["a", "c", "d"],
    );

    const atTwelve = filterSortPaginate(products, {
      ageMonths: 12,
      pageSize: 24,
    });
    // 0–9 must not appear for a 12-month-old
    assert.deepEqual(
      atTwelve.items.map((p) => p.id).sort(),
      ["c", "d"],
    );

    const atZero = filterSortPaginate(products, {
      ageMonths: 0,
      pageSize: 24,
    });
    assert.deepEqual(
      atZero.items.map((p) => p.id).sort(),
      ["a", "c"],
    );
  });

  it("does not map age from product name alone", () => {
    const suitability = extractVerifiedAgeFromText({
      name: "A-01 SLOW FLOW WIDE NECK TEAT 0-3 M",
      description: "SMALL SIZE WIDE NECK TEATS PK-2",
    });
    assert.equal(suitability.kind, "unspecified");
  });

  it("respects CMS reviewed unspecified over text extraction", () => {
    const suitability = resolveProductAgeSuitability({
      description: "0-6 months",
      ageReviewed: true,
    });
    assert.equal(suitability.kind, "unspecified");
  });
});
