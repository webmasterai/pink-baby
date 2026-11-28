import {
  findEligibleRulesForSku,
  isDiscountRuleActive,
} from "@/lib/cms/discount-rules-shared";
import type { DiscountRule, PromoCampaign } from "@/lib/cms/types";
import { storeTodayDateString } from "@/lib/store-time";

export type CampaignOfferSummary = {
  /** Hide the numeric discount block when null. */
  kind: "none" | "percent_exact" | "percent_up_to" | "fixed_exact" | "fixed_up_to" | "special";
  /** "UP TO" when mixed percentages / fixed amounts. */
  prefix: string | null;
  /** Whole number percent when kind is percent_*. */
  percent: number | null;
  /** PKR amount when kind is fixed_*. */
  amountPkr: number | null;
  /** Accessible full phrase, e.g. "Up to 40% off". */
  ariaLabel: string | null;
};

function emptySummary(): CampaignOfferSummary {
  return {
    kind: "none",
    prefix: null,
    percent: null,
    amountPkr: null,
    ariaLabel: null,
  };
}

/**
 * Linked discount rule IDs from a campaign (deduped, trimmed).
 */
export function campaignLinkedRuleIds(
  campaign: Pick<PromoCampaign, "discountRuleIds">,
): string[] {
  const ids = Array.isArray(campaign.discountRuleIds)
    ? campaign.discountRuleIds
    : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const id = String(raw || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Active linked rules for a campaign (schedule + enabled).
 */
export function resolveCampaignDiscountRules(
  campaign: Pick<PromoCampaign, "discountRuleIds">,
  allRules: DiscountRule[],
  today: string = storeTodayDateString(),
): DiscountRule[] {
  const linked = new Set(campaignLinkedRuleIds(campaign));
  if (!linked.size) return [];
  return allRules.filter(
    (r) =>
      linked.has(r.id) &&
      isDiscountRuleActive(r, today) &&
      // Zero eligible targets → no numeric popup offer (and no storefront effect).
      Array.isArray(r.assignments) &&
      r.assignments.length > 0,
  );
}

type AppliedDiscount = {
  type: "percent" | "fixed";
  value: number;
};

/**
 * Collect discounts that would actually apply to campaign target SKUs
 * (same conflict rules as storefront pricing).
 */
export function collectEffectiveCampaignDiscounts(
  linkedRules: DiscountRule[],
  today: string = storeTodayDateString(),
): AppliedDiscount[] {
  if (!linkedRules.length) return [];

  const skuKeys = new Map<
    string,
    { productId: string; variationId: string | null }
  >();
  for (const rule of linkedRules) {
    for (const a of rule.assignments) {
      const productId = a.productId?.trim();
      if (!productId) continue;
      const variationId = a.variationId ?? null;
      const key = `${productId}::${variationId || ""}`;
      if (!skuKeys.has(key)) skuKeys.set(key, { productId, variationId });
    }
  }

  const applied: AppliedDiscount[] = [];
  for (const { productId, variationId } of skuKeys.values()) {
    const eligible = findEligibleRulesForSku(
      linkedRules,
      productId,
      variationId,
      today,
    );
    if (eligible.length !== 1) continue;
    const rule = eligible[0]!;
    if (rule.type === "percent") {
      if (rule.value < 1 || rule.value > 99) continue;
      applied.push({ type: "percent", value: Math.round(rule.value) });
    } else {
      if (!(rule.value > 0)) continue;
      applied.push({ type: "fixed", value: Math.round(rule.value) });
    }
  }
  return applied;
}

/**
 * Derive popup discount display from effective campaign discounts.
 * Never invents a percent from badge labels.
 */
export function summarizeCampaignOffer(
  campaign: Pick<PromoCampaign, "discountRuleIds">,
  allRules: DiscountRule[],
  today: string = storeTodayDateString(),
): CampaignOfferSummary {
  const linked = resolveCampaignDiscountRules(campaign, allRules, today);
  const applied = collectEffectiveCampaignDiscounts(linked, today);
  if (!applied.length) return emptySummary();

  const types = new Set(applied.map((a) => a.type));
  if (types.size > 1) {
    return {
      kind: "special",
      prefix: null,
      percent: null,
      amountPkr: null,
      ariaLabel: "Special offers",
    };
  }

  if (types.has("percent")) {
    const values = [...new Set(applied.map((a) => a.value))].sort(
      (a, b) => a - b,
    );
    const max = values[values.length - 1]!;
    if (values.length === 1) {
      return {
        kind: "percent_exact",
        prefix: null,
        percent: max,
        amountPkr: null,
        ariaLabel: `${max}% off`,
      };
    }
    return {
      kind: "percent_up_to",
      prefix: "UP TO",
      percent: max,
      amountPkr: null,
      ariaLabel: `Up to ${max}% off`,
    };
  }

  const amounts = [...new Set(applied.map((a) => a.value))].sort(
    (a, b) => a - b,
  );
  const maxAmt = amounts[amounts.length - 1]!;
  if (amounts.length === 1) {
    return {
      kind: "fixed_exact",
      prefix: null,
      percent: null,
      amountPkr: maxAmt,
      ariaLabel: `Rs ${maxAmt.toLocaleString("en-PK")} off`,
    };
  }
  return {
    kind: "fixed_up_to",
    prefix: "UP TO",
    percent: null,
    amountPkr: maxAmt,
    ariaLabel: `Up to Rs ${maxAmt.toLocaleString("en-PK")} off`,
  };
}

/** Product IDs targeted by a campaign's currently active linked rules. */
export function campaignTargetProductIds(
  campaign: Pick<PromoCampaign, "discountRuleIds">,
  allRules: DiscountRule[],
  today: string = storeTodayDateString(),
): string[] {
  const linked = resolveCampaignDiscountRules(campaign, allRules, today);
  const ids = new Set<string>();
  for (const rule of linked) {
    for (const a of rule.assignments) {
      const productId = a.productId?.trim();
      if (!productId) continue;
      const eligible = findEligibleRulesForSku(
        linked,
        productId,
        a.variationId ?? null,
        today,
      );
      if (eligible.length === 1) ids.add(productId);
    }
  }
  return [...ids];
}

export function campaignOffersHref(campaignId: string): string {
  return `/offers/${encodeURIComponent(campaignId)}`;
}

export type CampaignOfferGapReason = {
  /** Short CMS-only explanation; never show on the storefront. */
  code:
    | "has_offer"
    | "no_linked_rules"
    | "linked_rules_inactive"
    | "no_assignments"
    | "no_effective_discount"
    | "conflicts_only";
  message: string;
  linkedRuleIds: string[];
  activeLinkedRuleIds: string[];
  assignmentCount: number;
};

/**
 * CMS diagnostic for why the popup numeric offer is hidden.
 * Does not invent percents from badge labels.
 */
export function explainCampaignOfferGap(
  campaign: Pick<PromoCampaign, "discountRuleIds">,
  allRules: DiscountRule[],
  today: string = storeTodayDateString(),
): CampaignOfferGapReason {
  const linkedIds = campaignLinkedRuleIds(campaign);
  const linkedRules = allRules.filter((r) => linkedIds.includes(r.id));
  const activeLinked = resolveCampaignDiscountRules(campaign, allRules, today);
  const assignmentCount = activeLinked.reduce(
    (n, r) => n + r.assignments.length,
    0,
  );
  const summary = summarizeCampaignOffer(campaign, allRules, today);

  if (summary.kind !== "none") {
    return {
      code: "has_offer",
      message: `Resolved offer: ${summary.ariaLabel}.`,
      linkedRuleIds: linkedIds,
      activeLinkedRuleIds: activeLinked.map((r) => r.id),
      assignmentCount,
    };
  }

  if (!linkedIds.length) {
    return {
      code: "no_linked_rules",
      message:
        "No Discount Rules linked. Link an enabled rule with explicit product targets to show an offer amount.",
      linkedRuleIds: linkedIds,
      activeLinkedRuleIds: [],
      assignmentCount: 0,
    };
  }

  if (!activeLinked.length) {
    const names = linkedRules
      .map((r) => r.internalName || r.id)
      .join(", ");
    return {
      code: "linked_rules_inactive",
      message: `Linked rule(s) are disabled, expired, or not yet started (${names}). The numeric offer stays hidden — this does not invent a percent from the badge.`,
      linkedRuleIds: linkedIds,
      activeLinkedRuleIds: [],
      assignmentCount: linkedRules.reduce((n, r) => n + r.assignments.length, 0),
    };
  }

  if (assignmentCount === 0) {
    return {
      code: "no_assignments",
      message:
        "Linked rules are active but have no explicit product/variation assignments. Empty selection means no products.",
      linkedRuleIds: linkedIds,
      activeLinkedRuleIds: activeLinked.map((r) => r.id),
      assignmentCount: 0,
    };
  }

  // Assignments exist but nothing applied (conflicts, invalid values, etc.)
  const skuKeys = new Set<string>();
  let conflictSkus = 0;
  for (const rule of activeLinked) {
    for (const a of rule.assignments) {
      const key = `${a.productId}::${a.variationId || ""}`;
      if (skuKeys.has(key)) continue;
      skuKeys.add(key);
      const eligible = findEligibleRulesForSku(
        activeLinked,
        a.productId,
        a.variationId ?? null,
        today,
      );
      if (eligible.length > 1) conflictSkus += 1;
    }
  }

  if (conflictSkus > 0 && conflictSkus === skuKeys.size) {
    return {
      code: "conflicts_only",
      message:
        "Every assigned SKU has conflicting active rules, so no discount is applied and the offer amount is hidden.",
      linkedRuleIds: linkedIds,
      activeLinkedRuleIds: activeLinked.map((r) => r.id),
      assignmentCount,
    };
  }

  return {
    code: "no_effective_discount",
    message:
      "Linked rules did not produce an effective discount on their explicit targets (check conflicts, values, and eligibility). Offer amount stays hidden.",
    linkedRuleIds: linkedIds,
    activeLinkedRuleIds: activeLinked.map((r) => r.id),
    assignmentCount,
  };
}
