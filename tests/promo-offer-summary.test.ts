import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  campaignOffersHref,
  campaignTargetProductIds,
  explainCampaignOfferGap,
  summarizeCampaignOffer,
} from "../lib/cms/promo-offer-summary.ts";
import {
  resolveEffectiveProductPricing,
} from "../lib/commerce/effective-pricing.ts";
import type { DiscountRule, PromoCampaign } from "../lib/cms/types.ts";

function rule(
  partial: Partial<DiscountRule> &
    Pick<DiscountRule, "id" | "type" | "value" | "assignments">,
): DiscountRule {
  return {
    internalName: partial.internalName ?? partial.id,
    badgeLabel: partial.badgeLabel ?? "",
    dealLabel: partial.dealLabel ?? "",
    enabled: partial.enabled ?? true,
    startsOn: partial.startsOn ?? null,
    endsOn: partial.endsOn ?? null,
    ...partial,
  };
}

function campaign(
  discountRuleIds: string[],
  id = "promo_test",
): Pick<PromoCampaign, "id" | "discountRuleIds"> {
  return { id, discountRuleIds };
}

describe("summarizeCampaignOffer", () => {
  it("hides numeric discount when no linked active rules", () => {
    const summary = summarizeCampaignOffer(
      campaign(["missing"]),
      [
        rule({
          id: "r1",
          type: "percent",
          value: 40,
          enabled: false,
          assignments: [{ productId: "p1", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "none");
    assert.equal(summary.percent, null);
  });

  it("hides numeric discount when linked rule is expired", () => {
    const summary = summarizeCampaignOffer(
      campaign(["r1"]),
      [
        rule({
          id: "r1",
          type: "percent",
          value: 40,
          startsOn: "2026-10-01",
          endsOn: "2026-10-31",
          assignments: [{ productId: "p1", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "none");
  });

  it("shows exact percent when all eligible targets match", () => {
    const summary = summarizeCampaignOffer(
      campaign(["r1"]),
      [
        rule({
          id: "r1",
          type: "percent",
          value: 10,
          assignments: [
            { productId: "p1", variationId: null },
            { productId: "p2", variationId: null },
          ],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "percent_exact");
    assert.equal(summary.percent, 10);
    assert.equal(summary.prefix, null);
    assert.equal(summary.ariaLabel, "10% off");
  });

  it("shows up to max percent for mixed percentage discounts", () => {
    const summary = summarizeCampaignOffer(
      campaign(["r10", "r40"]),
      [
        rule({
          id: "r10",
          type: "percent",
          value: 10,
          assignments: [{ productId: "p1", variationId: null }],
        }),
        rule({
          id: "r40",
          type: "percent",
          value: 40,
          assignments: [{ productId: "p2", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "percent_up_to");
    assert.equal(summary.percent, 40);
    assert.equal(summary.prefix, "UP TO");
    assert.equal(summary.ariaLabel, "Up to 40% off");
  });

  it("shows fixed PKR amount accurately", () => {
    const summary = summarizeCampaignOffer(
      campaign(["rf"]),
      [
        rule({
          id: "rf",
          type: "fixed",
          value: 500,
          assignments: [{ productId: "p1", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "fixed_exact");
    assert.equal(summary.amountPkr, 500);
    assert.match(summary.ariaLabel || "", /500/);
  });

  it("uses Special offers when percent and fixed cannot be summarised", () => {
    const summary = summarizeCampaignOffer(
      campaign(["rp", "rf"]),
      [
        rule({
          id: "rp",
          type: "percent",
          value: 10,
          assignments: [{ productId: "p1", variationId: null }],
        }),
        rule({
          id: "rf",
          type: "fixed",
          value: 200,
          assignments: [{ productId: "p2", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "special");
    assert.equal(summary.ariaLabel, "Special offers");
    assert.equal(summary.percent, null);
  });

  it("skips conflicting rules so no invented discount is shown", () => {
    const summary = summarizeCampaignOffer(
      campaign(["a", "b"]),
      [
        rule({
          id: "a",
          type: "percent",
          value: 10,
          assignments: [{ productId: "p1", variationId: null }],
        }),
        rule({
          id: "b",
          type: "percent",
          value: 40,
          assignments: [{ productId: "p1", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.kind, "none");
  });

  it("never reads percent from badge labels", () => {
    const summary = summarizeCampaignOffer(
      campaign(["r1"]),
      [
        rule({
          id: "r1",
          type: "percent",
          value: 15,
          badgeLabel: "40% OFF",
          assignments: [{ productId: "p1", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.equal(summary.percent, 15);
    assert.notEqual(summary.percent, 40);
  });
});

describe("campaignTargetProductIds", () => {
  it("returns only products with a single effective linked rule", () => {
    const ids = campaignTargetProductIds(
      campaign(["ok", "conflict-a", "conflict-b"]),
      [
        rule({
          id: "ok",
          type: "percent",
          value: 10,
          assignments: [{ productId: "good", variationId: null }],
        }),
        rule({
          id: "conflict-a",
          type: "percent",
          value: 10,
          assignments: [{ productId: "clash", variationId: null }],
        }),
        rule({
          id: "conflict-b",
          type: "percent",
          value: 20,
          assignments: [{ productId: "clash", variationId: null }],
        }),
        rule({
          id: "expired",
          type: "percent",
          value: 50,
          endsOn: "2026-01-01",
          assignments: [{ productId: "old", variationId: null }],
        }),
      ],
      "2026-11-21",
    );
    assert.deepEqual(ids, ["good"]);
  });
});

describe("campaignOffersHref", () => {
  it("builds filtered offers destination", () => {
    assert.equal(campaignOffersHref("promo_abc"), "/offers/promo_abc");
  });
});

describe("isolated 40% campaign verification", () => {
  const today = "2026-11-21";
  const selectedId = "prod-selected";
  const otherId = "prod-other";
  const alreadySaleId = "prod-already";

  const rule40: DiscountRule = rule({
    id: "rule_iso_40",
    type: "percent",
    value: 40,
    enabled: true,
    startsOn: today,
    endsOn: null,
    badgeLabel: "40% OFF",
    assignments: [{ productId: selectedId, variationId: null }],
  });

  const camp = campaign(["rule_iso_40"], "promo_iso_40");

  it("popup shows exact 40% OFF from the configured rule", () => {
    const summary = summarizeCampaignOffer(camp, [rule40], today);
    assert.equal(summary.kind, "percent_exact");
    assert.equal(summary.percent, 40);
    assert.equal(summary.prefix, null);
    assert.equal(summary.ariaLabel, "40% off");
  });

  it("only the explicitly assigned product receives the discount", () => {
    const rules = [rule40];
    const selected = resolveEffectiveProductPricing(
      {
        id: selectedId,
        available: true,
        stockStatus: "instock",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today, productId: selectedId },
    );
    const other = resolveEffectiveProductPricing(
      {
        id: otherId,
        available: true,
        stockStatus: "instock",
        pricing: {
          currency: "PKR",
          price: 1000,
          regularPrice: 1000,
          salePrice: null,
          onSale: false,
        },
      },
      { rules, today, productId: otherId },
    );
    assert.equal(selected.onSale, true);
    assert.equal(selected.price, 600);
    assert.equal(selected.discountRuleId, "rule_iso_40");
    assert.equal(other.onSale, false);
    assert.equal(other.price, 1000);
    assert.equal(other.discountRuleId, null);
  });

  it("already-discounted products stay unchanged (no stacking)", () => {
    const already = resolveEffectiveProductPricing(
      {
        id: alreadySaleId,
        available: true,
        stockStatus: "instock",
        saleStartsAt: today,
        saleEndsAt: null,
        pricing: {
          currency: "PKR",
          price: 800,
          regularPrice: 1000,
          salePrice: 800,
          onSale: true,
        },
      },
      {
        rules: [
          {
            ...rule40,
            assignments: [{ productId: alreadySaleId, variationId: null }],
          },
        ],
        today,
        productId: alreadySaleId,
      },
    );
    assert.equal(already.price, 800);
    assert.equal(already.discountRuleId, null);
    assert.match(already.skipReason || "", /already has an active sale/);
  });

  it("disable or expiry removes the popup offer", () => {
    const disabled = summarizeCampaignOffer(
      camp,
      [{ ...rule40, enabled: false }],
      today,
    );
    assert.equal(disabled.kind, "none");
    const expired = summarizeCampaignOffer(
      camp,
      [{ ...rule40, endsOn: "2026-11-01" }],
      today,
    );
    assert.equal(expired.kind, "none");
    const gap = explainCampaignOfferGap(
      camp,
      [{ ...rule40, enabled: false }],
      today,
    );
    assert.equal(gap.code, "linked_rules_inactive");
    assert.match(gap.message, /disabled|expired|not yet started/i);
  });

  it("shows no numeric offer when linked rule has zero eligible targets", () => {
    const emptyTargets = {
      ...rule40,
      enabled: true,
      badgeLabel: "40% OFF",
      value: 40,
      assignments: [],
    };
    const summary = summarizeCampaignOffer(camp, [emptyTargets], today);
    assert.equal(summary.kind, "none");
    assert.equal(summary.percent, null);
    const gap = explainCampaignOfferGap(camp, [emptyTargets], today);
    assert.ok(
      gap.code === "no_assignments" || gap.code === "linked_rules_inactive",
      gap.code,
    );
  });

  it("never invents 40% from a badge when the rule is inactive", () => {
    const summary = summarizeCampaignOffer(
      camp,
      [
        {
          ...rule40,
          enabled: false,
          badgeLabel: "40% OFF",
          value: 40,
        },
      ],
      today,
    );
    assert.equal(summary.kind, "none");
    assert.equal(summary.percent, null);
  });
});

describe("explainCampaignOfferGap", () => {
  it("explains missing linked rules", () => {
    const gap = explainCampaignOfferGap(campaign([]), [], "2026-11-21");
    assert.equal(gap.code, "no_linked_rules");
  });
});
