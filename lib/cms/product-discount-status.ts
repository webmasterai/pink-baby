/**
 * Admin-facing effective discount status for a product / variation.
 * Source of truth for rule overlays: published discount_rules.assignments.
 * Manual sales (product.pricing.salePrice / variation.compareAtPrice) are
 * separate stored prices — not cleared by removing a rule assignment.
 */

import type { DiscountRule, ProductRecord } from "@/lib/cms/types";
import {
  computeRuleSalePrice,
  findEligibleRulesForSku,
  formatDiscountRuleBadgeLabel,
  isDiscountRuleActive,
} from "@/lib/cms/discount-rules-shared";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "@/lib/commerce/effective-pricing";
import { storeTodayDateString } from "@/lib/store-time";

export type DiscountSourceKind =
  | "none"
  | "rule"
  | "manual_sale"
  | "rule_skipped_manual_sale";

export type ProductDiscountStatus = {
  kind: DiscountSourceKind;
  /** Authoritative selling price when computable. */
  effectivePrice: number | null;
  regularPrice: number | null;
  /** Rule overlay id when kind is rule (or skipped note). */
  ruleId: string | null;
  ruleName: string | null;
  badgeLabel: string | null;
  dealLabel: string | null;
  /** Short CMS label, e.g. "Rule · Festival (33% OFF)" */
  summary: string;
  /** True when a whole-product assignment exists on an active-or-inactive rule. */
  assignedRuleId: string | null;
  assignedRuleName: string | null;
};

function findWholeProductAssignment(
  rules: DiscountRule[],
  productId: string,
): DiscountRule | null {
  for (const rule of rules) {
    if (
      rule.assignments.some(
        (a) => a.productId === productId && a.variationId == null,
      )
    ) {
      return rule;
    }
  }
  return null;
}

function findVariationAssignment(
  rules: DiscountRule[],
  productId: string,
  variationId: string,
): DiscountRule | null {
  for (const rule of rules) {
    if (
      rule.assignments.some(
        (a) => a.productId === productId && a.variationId === variationId,
      )
    ) {
      return rule;
    }
  }
  return null;
}

export function describeProductDiscountStatus(
  product: Pick<
    ProductRecord,
    | "id"
    | "pricing"
    | "saleStartsAt"
    | "saleEndsAt"
    | "available"
    | "stockStatus"
    | "stockQuantity"
    | "sizeVariations"
  >,
  rules: DiscountRule[],
  today: string = storeTodayDateString(),
): ProductDiscountStatus {
  const assigned = findWholeProductAssignment(rules, product.id);
  const effective = resolveEffectiveProductPricing(product, {
    rules,
    today,
    productId: product.id,
  });

  const regular =
    effective.regularPrice ??
    product.pricing?.regularPrice ??
    product.pricing?.price ??
    null;

  const hasManual =
    Boolean(product.pricing?.onSale) &&
    product.pricing?.salePrice != null &&
    regular != null &&
    product.pricing.salePrice < regular;

  if (effective.discountRuleId) {
    const rule = rules.find((r) => r.id === effective.discountRuleId) || null;
    const badge =
      effective.badgeLabel ||
      (rule ? formatDiscountRuleBadgeLabel(rule) : null);
    return {
      kind: "rule",
      effectivePrice: effective.price,
      regularPrice: regular,
      ruleId: effective.discountRuleId,
      ruleName: rule?.internalName || null,
      badgeLabel: badge,
      dealLabel: effective.dealLabel || rule?.dealLabel || null,
      summary: [
        "Rule",
        rule?.internalName,
        badge,
        effective.dealLabel || rule?.dealLabel || null,
      ]
        .filter(Boolean)
        .join(" · "),
      assignedRuleId: assigned?.id || effective.discountRuleId,
      assignedRuleName: assigned?.internalName || rule?.internalName || null,
    };
  }

  if (hasManual && effective.onSale) {
    return {
      kind: "manual_sale",
      effectivePrice: effective.price,
      regularPrice: regular,
      ruleId: null,
      ruleName: null,
      badgeLabel: "Sale",
      dealLabel: null,
      summary: "Manual sale price (product record)",
      assignedRuleId: assigned?.id || null,
      assignedRuleName: assigned?.internalName || null,
    };
  }

  if (hasManual && assigned && isDiscountRuleActive(assigned, today)) {
    return {
      kind: "rule_skipped_manual_sale",
      effectivePrice: effective.price,
      regularPrice: regular,
      ruleId: assigned.id,
      ruleName: assigned.internalName,
      badgeLabel: formatDiscountRuleBadgeLabel(assigned) || null,
      dealLabel: assigned.dealLabel || null,
      summary: `Manual sale active · rule “${assigned.internalName}” skipped`,
      assignedRuleId: assigned.id,
      assignedRuleName: assigned.internalName,
    };
  }

  if (assigned) {
    const active = isDiscountRuleActive(assigned, today);
    return {
      kind: "none",
      effectivePrice: effective.price,
      regularPrice: regular,
      ruleId: null,
      ruleName: null,
      badgeLabel: null,
      dealLabel: null,
      summary: active
        ? `Assigned “${assigned.internalName}” (not applying)`
        : `Assigned “${assigned.internalName}” (disabled / out of window)`,
      assignedRuleId: assigned.id,
      assignedRuleName: assigned.internalName,
    };
  }

  return {
    kind: "none",
    effectivePrice: effective.price,
    regularPrice: regular,
    ruleId: null,
    ruleName: null,
    badgeLabel: null,
    dealLabel: null,
    summary: "No discount",
    assignedRuleId: null,
    assignedRuleName: null,
  };
}

export function describeVariationDiscountStatus(
  product: Pick<
    ProductRecord,
    "id" | "saleStartsAt" | "saleEndsAt" | "sizeVariations"
  >,
  variationId: string,
  rules: DiscountRule[],
  today: string = storeTodayDateString(),
): ProductDiscountStatus | null {
  const variation = (product.sizeVariations || []).find(
    (v) => v.id === variationId,
  );
  if (!variation) return null;

  const assigned =
    findVariationAssignment(rules, product.id, variationId) ||
    findWholeProductAssignment(rules, product.id);

  const effective = resolveEffectiveVariationPrice(
    variation,
    {
      id: product.id,
      saleStartsAt: product.saleStartsAt,
      saleEndsAt: product.saleEndsAt,
    },
    { rules, today, productId: product.id, variationId },
  );

  const hasManual =
    variation.compareAtPrice != null &&
    Number.isFinite(variation.compareAtPrice) &&
    variation.compareAtPrice > variation.price;

  if (effective.discountRuleId) {
    const rule = rules.find((r) => r.id === effective.discountRuleId) || null;
    const badge =
      effective.badgeLabel ||
      (rule ? formatDiscountRuleBadgeLabel(rule) : null);
    return {
      kind: "rule",
      effectivePrice: effective.price,
      regularPrice: effective.regularPrice,
      ruleId: effective.discountRuleId,
      ruleName: rule?.internalName || null,
      badgeLabel: badge,
      dealLabel: effective.dealLabel || rule?.dealLabel || null,
      summary: ["Rule", rule?.internalName, badge].filter(Boolean).join(" · "),
      assignedRuleId: assigned?.id || effective.discountRuleId,
      assignedRuleName: assigned?.internalName || rule?.internalName || null,
    };
  }

  if (hasManual && effective.onSale) {
    return {
      kind: "manual_sale",
      effectivePrice: effective.price,
      regularPrice: effective.regularPrice,
      ruleId: null,
      ruleName: null,
      badgeLabel: "Sale",
      dealLabel: null,
      summary: "Manual sale (variation compare-at)",
      assignedRuleId: assigned?.id || null,
      assignedRuleName: assigned?.internalName || null,
    };
  }

  if (assigned) {
    return {
      kind: "none",
      effectivePrice: effective.price,
      regularPrice: effective.regularPrice,
      ruleId: null,
      ruleName: null,
      badgeLabel: null,
      dealLabel: null,
      summary: isDiscountRuleActive(assigned, today)
        ? `Assigned “${assigned.internalName}” (not applying)`
        : `Assigned “${assigned.internalName}” (disabled / out of window)`,
      assignedRuleId: assigned.id,
      assignedRuleName: assigned.internalName,
    };
  }

  return {
    kind: "none",
    effectivePrice: effective.price,
    regularPrice: effective.regularPrice,
    ruleId: null,
    ruleName: null,
    badgeLabel: null,
    dealLabel: null,
    summary: "No discount",
    assignedRuleId: null,
    assignedRuleName: null,
  };
}

/**
 * Batch assign / remove explicit targets on the discount_rules payload.
 * Never invents catalog-wide targeting. Empty targets ⇒ no-op.
 */
export function applyDiscountAssignmentBatch(
  rules: DiscountRule[],
  opts: {
    mode: "assign" | "remove";
    /** Required for assign; optional for remove (null = all rules). */
    ruleId: string | null;
    targets: { productId: string; variationId: string | null }[];
  },
): { rules: DiscountRule[]; changed: number; error?: string } {
  const targets = opts.targets
    .map((t) => ({
      productId: String(t.productId || "").trim(),
      variationId:
        t.variationId == null || t.variationId === ""
          ? null
          : String(t.variationId).trim() || null,
    }))
    .filter((t) => t.productId);

  if (!targets.length) {
    return {
      rules,
      changed: 0,
      error:
        "No products selected. Zero selection means no discount assignment changes.",
    };
  }

  if (opts.mode === "assign") {
    const ruleId = String(opts.ruleId || "").trim();
    if (!ruleId) {
      return { rules, changed: 0, error: "Select a discount rule to assign." };
    }
    if (!rules.some((r) => r.id === ruleId)) {
      return { rules, changed: 0, error: "Discount rule not found." };
    }

    let changed = 0;
    let next = rules.map((rule) => {
      let assignments = [...rule.assignments];
      for (const t of targets) {
        const before = assignments.length;
        if (t.variationId == null) {
          // Whole-product: drop any whole-product row on every rule first.
          assignments = assignments.filter(
            (a) => !(a.productId === t.productId && a.variationId == null),
          );
        } else {
          assignments = assignments.filter(
            (a) =>
              !(
                a.productId === t.productId &&
                a.variationId === t.variationId
              ),
          );
        }
        if (assignments.length !== before && rule.id !== ruleId) {
          changed += 1;
        }
      }
      return { ...rule, assignments };
    });

    next = next.map((rule) => {
      if (rule.id !== ruleId) return rule;
      const assignments = [...rule.assignments];
      for (const t of targets) {
        const exists = assignments.some(
          (a) =>
            a.productId === t.productId &&
            (a.variationId || null) === t.variationId,
        );
        if (!exists) {
          assignments.push({
            productId: t.productId,
            variationId: t.variationId,
          });
          changed += 1;
        }
      }
      // Assigning targets is an explicit staff action — enable the rule so
      // published overlays take effect (still requires ≥1 assignment).
      return { ...rule, assignments, enabled: assignments.length > 0 };
    });

    return { rules: next, changed };
  }

  // remove
  const onlyRule = opts.ruleId ? String(opts.ruleId).trim() : "";
  let changed = 0;
  const next = rules.map((rule) => {
    if (onlyRule && rule.id !== onlyRule) return rule;
    let assignments = [...rule.assignments];
    for (const t of targets) {
      const before = assignments.length;
      if (t.variationId == null) {
        assignments = assignments.filter(
          (a) => !(a.productId === t.productId && a.variationId == null),
        );
      } else {
        assignments = assignments.filter(
          (a) =>
            !(
              a.productId === t.productId && a.variationId === t.variationId
            ),
        );
      }
      if (assignments.length !== before) changed += 1;
    }
    return { ...rule, assignments };
  });

  return { rules: next, changed };
}

/** Preview helper: proposed sale from a rule against a base price. */
export function previewRuleOnBase(
  base: number | null,
  rule: Pick<DiscountRule, "type" | "value"> | null,
): number | null {
  if (base == null || !rule) return null;
  return computeRuleSalePrice(base, rule).price;
}

export function listAssignedRuleIdsForProduct(
  rules: DiscountRule[],
  productId: string,
): string[] {
  const ids: string[] = [];
  for (const rule of rules) {
    if (
      rule.assignments.some((a) => a.productId === productId) &&
      !ids.includes(rule.id)
    ) {
      ids.push(rule.id);
    }
  }
  return ids;
}

/** Used by tests / diagnostics — eligible active rule count for a SKU. */
export function countEligibleRulesForSku(
  rules: DiscountRule[],
  productId: string,
  variationId: string | null,
  today: string = storeTodayDateString(),
): number {
  return findEligibleRulesForSku(rules, productId, variationId, today).length;
}
