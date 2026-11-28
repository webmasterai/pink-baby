import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyWholeProductDiscountAssignment,
  assignmentMatchesSku,
  computeRuleSalePrice,
  countDiscountRuleTargets,
  findDiscountAssignmentConflicts,
  findEligibleRulesForSku,
  formatDiscountRuleBadgeLabel,
  isDiscountRuleActive,
  normalizeDiscountRulesPayload,
  validateDiscountRuleFields,
} from "../lib/cms/discount-rules-shared.ts";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "../lib/commerce/effective-pricing.ts";
import { filterSortPaginate } from "../lib/catalog-query.ts";
import type { DiscountRule } from "../lib/cms/types.ts";
import type { Product } from "../content/products-client.ts";

function rule(partial: Partial<DiscountRule> & Pick<DiscountRule, "id">): DiscountRule {
  return {
    id: partial.id,
    internalName: partial.internalName || partial.id,
    badgeLabel: partial.badgeLabel || "",
    dealLabel: partial.dealLabel || "",
    type: partial.type || "percent",
    value: partial.value ?? 10,
    enabled: partial.enabled ?? true,
    startsOn: partial.startsOn ?? null,
    endsOn: partial.endsOn ?? null,
    assignments: partial.assignments || [],
  };
}

describe("discount rules normalize", () => {
  it("defaults empty payload", () => {
    assert.deepEqual(normalizeDiscountRulesPayload(null), { rules: [] });
  });

  it("keeps valid rules", () => {
    const payload = normalizeDiscountRulesPayload({
      rules: [
        {
          id: "r1",
          internalName: "Spring",
          badgeLabel: "10% OFF",
          type: "percent",
          value: 10,
          enabled: true,
          startsOn: "2026-01-01",
          endsOn: null,
          assignments: [{ productId: "p1", variationId: null }],
        },
      ],
    });
    assert.equal(payload.rules.length, 1);
    assert.equal(payload.rules[0].badgeLabel, "10% OFF");
  });

  it("derives badge from value and ignores misleading stored badge text", () => {
    const payload = normalizeDiscountRulesPayload({
      rules: [
        {
          id: "r33",
          internalName: "Festival 33",
          badgeLabel: "40% OFF",
          dealLabel: "Festival Offer",
          type: "percent",
          value: 33,
          enabled: false,
          startsOn: null,
          endsOn: null,
          assignments: [{ productId: "p1", variationId: null }],
        },
      ],
    });
    assert.equal(payload.rules[0]?.value, 33);
    assert.equal(payload.rules[0]?.badgeLabel, "33% OFF");
    assert.equal(payload.rules[0]?.dealLabel, "Festival Offer");
    assert.equal(
      formatDiscountRuleBadgeLabel({ type: "fixed", value: 150 }),
      "Rs 150 OFF",
    );
  });
});

describe("discount rule schedule", () => {
  it("respects enabled and date window", () => {
    const r = rule({
      id: "r1",
      enabled: true,
      startsOn: "2026-11-01",
      endsOn: "2026-11-30",
      assignments: [{ productId: "p1", variationId: null }],
    });
    assert.equal(isDiscountRuleActive(r, "2026-11-15"), true);
    assert.equal(isDiscountRuleActive(r, "2026-10-31"), false);
    assert.equal(isDiscountRuleActive(r, "2026-12-01"), false);
    assert.equal(isDiscountRuleActive({ ...r, enabled: false }, "2026-11-15"), false);
    assert.equal(
      isDiscountRuleActive({ ...r, assignments: [] }, "2026-11-15"),
      false,
    );
  });
});

describe("discount conflicts", () => {
  it("detects overlapping assignments", () => {
    const rules = [
      rule({
        id: "a",
        assignments: [{ productId: "p1", variationId: null }],
      }),
      rule({
        id: "b",
        assignments: [{ productId: "p1", variationId: null }],
      }),
    ];
    const conflicts = findDiscountAssignmentConflicts(rules, "2026-11-15");
    assert.equal(conflicts.length, 1);
    assert.deepEqual(conflicts[0].ruleIds.sort(), ["a", "b"]);
    assert.equal(findEligibleRulesForSku(rules, "p1", null, "2026-11-15").length, 2);
  });
});

describe("computeRuleSalePrice", () => {
  it("percent and fixed", () => {
    assert.equal(computeRuleSalePrice(1000, { type: "percent", value: 10 }).price, 900);
    assert.equal(computeRuleSalePrice(1000, { type: "fixed", value: 150 }).price, 850);
    assert.equal(computeRuleSalePrice(1000, { type: "percent", value: 0 }).price, null);
    assert.equal(computeRuleSalePrice(1000, { type: "fixed", value: 1000 }).price, null);
  });
});

describe("effective pricing + rules", () => {
  it("applies single eligible rule", () => {
    const rules = [
      rule({
        id: "r1",
        badgeLabel: "20% OFF",
        dealLabel: "New Festival",
        type: "percent",
        value: 20,
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.onSale, true);
    assert.equal(effective.price, 800);
    assert.equal(effective.badgeLabel, "20% OFF");
    assert.equal(effective.dealLabel, "New Festival");
    assert.equal(effective.discountRuleId, "r1");
  });

  it("does not stack onto active stored sale", () => {
    const rules = [
      rule({
        id: "r1",
        type: "percent",
        value: 50,
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        pricing: {
          currency: "PKR",
          price: 800,
          regularPrice: 1000,
          salePrice: 800,
          onSale: true,
        },
        saleStartsAt: "2026-11-01",
        saleEndsAt: "2026-11-30",
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.price, 800);
    assert.equal(effective.discountRuleId, null);
    assert.match(effective.skipReason || "", /already has an active sale/);
  });

  it("blocks conflicting rules", () => {
    const rules = [
      rule({
        id: "a",
        value: 10,
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
      rule({
        id: "b",
        value: 20,
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.onSale, false);
    assert.equal(effective.price, 1000);
    assert.match(effective.skipReason || "", /Conflicting/);
  });

  it("skips expired rules", () => {
    const rules = [
      rule({
        id: "r1",
        endsOn: "2026-10-01",
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.onSale, false);
    assert.equal(effective.price, 1000);
  });

  it("applies rule to variation without compareAt", () => {
    const rules = [
      rule({
        id: "r1",
        type: "fixed",
        value: 100,
        badgeLabel: "Size deal",
        dealLabel: "Size deal",
        assignments: [{ productId: "prod-1", variationId: "sv1" }],
      }),
    ];
    const effective = resolveEffectiveVariationPrice(
      {
        id: "sv1",
        sku: "SKU-1",
        sizeLabel: "0-3M",
        price: 900,
        stockQuantity: 5,
        enabled: true,
      },
      { id: "prod-1" },
      { rules, today: "2026-11-15", productId: "prod-1", variationId: "sv1" },
    );
    assert.equal(effective.onSale, true);
    assert.equal(effective.price, 800);
    assert.equal(effective.badgeLabel, "Rs 100 OFF");
    assert.equal(effective.dealLabel, "Size deal");
  });

  it("storefront badge follows value even when stored badgeLabel is wrong", () => {
    const rules = [
      rule({
        id: "r1",
        type: "percent",
        value: 33,
        badgeLabel: "40% OFF",
        dealLabel: "Festival Offer",
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.price, 670);
    assert.equal(effective.badgeLabel, "33% OFF");
    assert.equal(effective.dealLabel, "Festival Offer");
  });
});

describe("catalog onSale filter with discount rules", () => {
  it("includes products discounted only by published rules", () => {
    const products = [
      {
        id: "p-full",
        slug: "full",
        name: "Full price",
        categorySlug: "teats",
        categorySlugs: ["teats"],
        image: "",
        imageAlt: "",
        images: [],
        shortDescription: "",
        description: "",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
        available: true,
        stockStatus: "instock",
        featured: false,
        attributes: [],
        isNewArrival: false,
        arrivalDate: null,
        firstPublishedAt: "2026-11-01T00:00:00.000Z",
        ageSuitability: { allAges: true, minMonths: null, maxMonths: null },
        sizeVariations: [],
        highlights: [],
        relatedProductIds: [],
        upsellProductIds: [],
        crossSellProductIds: [],
      },
      {
        id: "p-rule",
        slug: "ruled",
        name: "Rule sale",
        categorySlug: "teats",
        categorySlugs: ["teats"],
        image: "",
        imageAlt: "",
        images: [],
        shortDescription: "",
        description: "",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
        available: true,
        stockStatus: "instock",
        featured: false,
        attributes: [],
        isNewArrival: false,
        arrivalDate: null,
        firstPublishedAt: "2026-11-01T00:00:00.000Z",
        ageSuitability: { allAges: true, minMonths: null, maxMonths: null },
        sizeVariations: [],
        highlights: [],
        relatedProductIds: [],
        upsellProductIds: [],
        crossSellProductIds: [],
      },
    ] as Product[];

    const rules = [
      rule({
        id: "festive",
        value: 20,
        badgeLabel: "20% OFF",
        assignments: [{ productId: "p-rule", variationId: null }],
      }),
    ];

    const withoutRules = filterSortPaginate(products, {
      onSale: true,
      pageSize: 24,
    });
    assert.equal(withoutRules.total, 0);

    const withRules = filterSortPaginate(products, {
      onSale: true,
      discountRules: rules,
      pageSize: 24,
    });
    assert.equal(withRules.total, 1);
    assert.equal(withRules.items[0]?.id, "p-rule");
  });
});

describe("whole-product assignment sync", () => {
  it("clearing assignment removes the rule effect for that product only", () => {
    const rules = [
      rule({
        id: "festival",
        value: 33,
        assignments: [
          { productId: "wc-1655", variationId: null },
          { productId: "wc-1660", variationId: null },
          { productId: "wc-keep", variationId: null },
          { productId: "wc-1655", variationId: "sv_keep" },
        ],
      }),
    ];
    const next = applyWholeProductDiscountAssignment(rules, "wc-1655", null);
    assert.deepEqual(
      next[0]!.assignments.map((a) => `${a.productId}:${a.variationId || ""}`),
      ["wc-1660:", "wc-keep:", "wc-1655:sv_keep"],
    );

    const pricingGone = resolveEffectiveProductPricing(
      {
        id: "wc-1655",
        pricing: {
          currency: "PKR",
          price: 1300,
          regularPrice: 1300,
          salePrice: null,
          onSale: false,
        },
      },
      { rules: next, today: "2026-11-23", productId: "wc-1655" },
    );
    assert.equal(pricingGone.price, 1300);
    assert.equal(pricingGone.onSale, false);
    assert.equal(pricingGone.discountRuleId, null);

    const pricingKept = resolveEffectiveProductPricing(
      {
        id: "wc-keep",
        pricing: {
          currency: "PKR",
          price: 1300,
          regularPrice: 1300,
          salePrice: null,
          onSale: false,
        },
      },
      { rules: next, today: "2026-11-23", productId: "wc-keep" },
    );
    assert.equal(pricingKept.price, 871);
    assert.equal(pricingKept.discountRuleId, "festival");
  });
});

describe("explicit targeting semantics", () => {
  it("empty assignments never match any SKU", () => {
    const rules = [rule({ id: "empty", assignments: [] })];
    assert.equal(
      findEligibleRulesForSku(rules, "prod-1", null, "2026-11-15").length,
      0,
    );
    assert.equal(
      normalizeDiscountRulesPayload({
        rules: [{ ...rules[0], enabled: true, assignments: [] }],
      }).rules[0]?.enabled,
      false,
    );
  });

  it("enabled rule with zero targets affects no prices or badges", () => {
    // Simulate a stale raw row that claims enabled without targets.
    const rawEnabledEmpty = rule({
      id: "zero",
      value: 40,
      enabled: true,
      dealLabel: "Festival",
      badgeLabel: "40% OFF",
      assignments: [],
    });
    assert.equal(isDiscountRuleActive(rawEnabledEmpty, "2026-11-23"), false);

    const normalized = normalizeDiscountRulesPayload({
      rules: [rawEnabledEmpty],
    }).rules[0]!;
    assert.equal(normalized.enabled, false);
    assert.equal(normalized.assignments.length, 0);

    const pricing = resolveEffectiveProductPricing(
      {
        id: "prod-any",
        available: true,
        stockStatus: "instock",
        pricing: {
          currency: "PKR",
          price: 1300,
          regularPrice: 1300,
          salePrice: null,
          onSale: false,
        },
      },
      {
        rules: [normalized],
        today: "2026-11-23",
        productId: "prod-any",
      },
    );
    assert.equal(pricing.price, 1300);
    assert.equal(pricing.onSale, false);
    assert.equal(pricing.badgeLabel, null);
    assert.equal(pricing.dealLabel, null);
    assert.equal(pricing.discountRuleId, null);
  });

  it("select one → only that product; clear selection → base price and labels gone", () => {
    const today = "2026-11-23";
    const base = {
      available: true as const,
      stockStatus: "instock",
      pricing: {
        currency: "PKR" as const,
        price: 1000,
        regularPrice: 1000,
        salePrice: null,
        onSale: false,
      },
    };

    // 1) Zero targets
    let rules: DiscountRule[] = [
      rule({
        id: "solo",
        value: 33,
        enabled: true,
        dealLabel: "Festival Offer",
        assignments: [],
      }),
    ];
    rules = normalizeDiscountRulesPayload({ rules }).rules;
    assert.equal(rules[0]!.enabled, false);

    for (const id of ["p-a", "p-b"]) {
      const eff = resolveEffectiveProductPricing(
        { id, ...base },
        { rules, today, productId: id },
      );
      assert.equal(eff.price, 1000);
      assert.equal(eff.onSale, false);
      assert.equal(eff.badgeLabel, null);
      assert.equal(eff.dealLabel, null);
    }

    // 2) Select only p-a
    rules = normalizeDiscountRulesPayload({
      rules: [
        {
          ...rules[0]!,
          enabled: true,
          assignments: [{ productId: "p-a", variationId: null }],
        },
      ],
    }).rules;
    assert.equal(rules[0]!.enabled, true);

    const selected = resolveEffectiveProductPricing(
      { id: "p-a", ...base },
      { rules, today, productId: "p-a" },
    );
    const other = resolveEffectiveProductPricing(
      { id: "p-b", ...base },
      { rules, today, productId: "p-b" },
    );
    assert.equal(selected.price, 670);
    assert.equal(selected.onSale, true);
    assert.equal(selected.badgeLabel, "33% OFF");
    assert.equal(selected.dealLabel, "Festival Offer");
    assert.equal(selected.discountRuleId, "solo");
    assert.equal(other.price, 1000);
    assert.equal(other.onSale, false);
    assert.equal(other.badgeLabel, null);
    assert.equal(other.dealLabel, null);
    assert.equal(other.discountRuleId, null);

    // 3) Clear selection (as Publish would persist after normalize)
    rules = normalizeDiscountRulesPayload({
      rules: [
        {
          ...rules[0]!,
          enabled: true,
          assignments: [],
        },
      ],
    }).rules;
    assert.equal(rules[0]!.enabled, false);
    assert.equal(rules[0]!.assignments.length, 0);

    const cleared = resolveEffectiveProductPricing(
      { id: "p-a", ...base },
      { rules, today, productId: "p-a" },
    );
    assert.equal(cleared.price, 1000);
    assert.equal(cleared.onSale, false);
    assert.equal(cleared.badgeLabel, null);
    assert.equal(cleared.dealLabel, null);
    assert.equal(cleared.discountRuleId, null);
  });

  it("parent assignment covers variations; one variation does not hit siblings", () => {
    assert.equal(
      assignmentMatchesSku(
        { productId: "p1", variationId: null },
        "p1",
        "sv2",
      ),
      true,
    );
    assert.equal(
      assignmentMatchesSku(
        { productId: "p1", variationId: "sv1" },
        "p1",
        "sv2",
      ),
      false,
    );
    const rules = [
      rule({
        id: "only-sv1",
        value: 10,
        assignments: [{ productId: "p1", variationId: "sv1" }],
      }),
    ];
    assert.equal(
      findEligibleRulesForSku(rules, "p1", "sv1", "2026-11-15").length,
      1,
    );
    assert.equal(
      findEligibleRulesForSku(rules, "p1", "sv2", "2026-11-15").length,
      0,
    );
  });

  it("skips out-of-stock products for rule discounts", () => {
    const rules = [
      rule({
        id: "r1",
        value: 10,
        assignments: [{ productId: "prod-1", variationId: null }],
      }),
    ];
    const effective = resolveEffectiveProductPricing(
      {
        id: "prod-1",
        available: false,
        stockStatus: "outofstock",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today: "2026-11-15", productId: "prod-1" },
    );
    assert.equal(effective.onSale, false);
    assert.equal(effective.price, 1000);
    assert.match(effective.skipReason || "", /out of stock/i);
  });

  it("blocks enabling a rule with zero targets", () => {
    assert.match(
      validateDiscountRuleFields({
        internalName: "x",
        type: "percent",
        value: 10,
        enabled: true,
        assignments: [],
      }) || "",
      /at least one/i,
    );
  });

  it("counts products and variations for admin summary", () => {
    const counts = countDiscountRuleTargets({
      assignments: [
        { productId: "a", variationId: null },
        { productId: "b", variationId: "v1" },
        { productId: "b", variationId: "v2" },
      ],
    });
    assert.equal(counts.productCount, 2);
    assert.equal(counts.variationCount, 2);
    assert.equal(counts.wholeProductCount, 1);
  });
});
