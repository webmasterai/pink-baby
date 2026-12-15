import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AGE_INACTIVITY_MS,
  AGE_MONTH_PRESETS,
  extractVerifiedAgeFromText,
  formatAgeSuitabilityLabel,
  formatAgeSuitabilitySentence,
  normalizeAgeSuitability,
  parseAgeMonthsParam,
  productSuitableForAgeMonths,
  resolveProductAgeSuitability,
  shouldPromptBabyAgePopup,
} from "../lib/baby-age";
import { filterSortPaginate } from "../lib/catalog-query";
import { getProductsByCategory } from "../content/products";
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

    // Missing maxMonths (3M+): excluded under active age filter until upper bound is mapped
    assert.equal(productSuitableForAgeMonths(product3plus, 0), false);
    assert.equal(productSuitableForAgeMonths(product3plus, 2), false);
    assert.equal(productSuitableForAgeMonths(product3plus, 3), false);
    assert.equal(productSuitableForAgeMonths(product3plus, 12), false);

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
        name: "3M+ bottle (missing max)",
        ageSuitability: { kind: "range", minMonths: 3, maxMonths: null },
      }),
    ];
    const atSix = filterSortPaginate(products, {
      ageMonths: 6,
      pageSize: 24,
    });
    assert.deepEqual(
      atSix.items.map((p) => p.id).sort(),
      ["a", "c"],
    );

    const atTwelve = filterSortPaginate(products, {
      ageMonths: 12,
      pageSize: 24,
    });
    // 0–9 and missing-max (d) must not appear for a 12-month-old
    assert.deepEqual(
      atTwelve.items.map((p) => p.id).sort(),
      ["c"],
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

  it("matches current baby age against both min and max boundaries (non-cumulative)", () => {
    const r0_3 = { kind: "range" as const, minMonths: 0, maxMonths: 3 };
    const r6_12 = { kind: "range" as const, minMonths: 6, maxMonths: 12 };
    const r24_36 = { kind: "range" as const, minMonths: 24, maxMonths: 36 };

    assert.equal(productSuitableForAgeMonths(r0_3, 3), true);
    assert.equal(productSuitableForAgeMonths(r0_3, 6), false);

    assert.equal(productSuitableForAgeMonths(r6_12, 6), true);
    assert.equal(productSuitableForAgeMonths(r6_12, 12), true);
    assert.equal(productSuitableForAgeMonths(r6_12, 36), false);

    assert.equal(productSuitableForAgeMonths(r24_36, 12), false);
    assert.equal(productSuitableForAgeMonths(r24_36, 36), true);
  });

  it("prompts on first visit, suppresses during active visit, and re-prompts after 2h inactivity", () => {
    const t0 = 1_700_000_000_000;

    // First visit
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/",
        urlAge: null,
        visitShown: false,
        lastActiveAt: null,
        now: t0,
      }),
      true,
    );

    // Same active visit (10 minutes later) -> suppressed
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/category/feeding-bottles",
        urlAge: null,
        visitShown: true,
        lastActiveAt: t0,
        now: t0 + 10 * 60 * 1000,
      }),
      false,
    );

    // Returning after 2 hours of inactivity -> prompts again
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/",
        urlAge: null,
        visitShown: true,
        lastActiveAt: t0,
        now: t0 + AGE_INACTIVITY_MS,
      }),
      true,
    );

    // Never interrupts checkout or order confirmation even after 2h inactivity
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/checkout",
        urlAge: null,
        visitShown: true,
        lastActiveAt: t0,
        now: t0 + AGE_INACTIVITY_MS + 60_000,
      }),
      false,
    );
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/checkout/confirmation/PB-20261215-ABC123",
        urlAge: null,
        visitShown: true,
        lastActiveAt: t0,
        now: t0 + AGE_INACTIVITY_MS + 60_000,
      }),
      false,
    );

    // Explicit URL age param suppresses popup
    assert.equal(
      shouldPromptBabyAgePopup({
        pathname: "/search",
        urlAge: 6,
        visitShown: false,
        lastActiveAt: null,
        now: t0,
      }),
      false,
    );
  });

  it("excludes feeding-bottles without verified maxMonths and unspecified products under active age filter", () => {
    const bottles = getProductsByCategory("feeding-bottles");
    assert.ok(bottles.length > 0);
    for (const preset of AGE_MONTH_PRESETS) {
      const res = filterSortPaginate(bottles, {
        ageMonths: preset.months,
        pageSize: 100,
      });
      for (const item of res.items) {
        assert.notEqual(item.ageSuitability.kind, "unspecified");
        if (item.ageSuitability.kind === "range") {
          assert.notEqual(item.ageSuitability.maxMonths, null);
        }
        assert.equal(
          productSuitableForAgeMonths(item.ageSuitability, preset.months),
          true,
        );
      }
    }
  });
});
