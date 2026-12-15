import type {
  DiscountRule,
  DiscountRuleAssignment,
  DiscountRulesPayload,
} from "@/lib/cms/types";
import {
  normalizeStoreDateString,
  storeTodayDateString,
} from "@/lib/store-time";

export type NormalizeDiscountRuleOptions = {
  /** Preserve leading/trailing spaces while editing in admin inputs. */
  preserveInput?: boolean;
};

export function normalizeDiscountRulesPayload(
  raw: unknown,
  opts?: NormalizeDiscountRuleOptions,
): DiscountRulesPayload {
  const rulesIn =
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as DiscountRulesPayload).rules)
      ? (raw as DiscountRulesPayload).rules
      : [];
  const rules: DiscountRule[] = [];
  const seen = new Set<string>();
  for (const item of rulesIn) {
    const rule = normalizeDiscountRule(item, opts);
    if (!rule || seen.has(rule.id)) continue;
    seen.add(rule.id);
    rules.push(rule);
  }
  return { rules };
}

export function normalizeDiscountRule(
  raw: unknown,
  opts?: NormalizeDiscountRuleOptions,
): DiscountRule | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id || "").trim();
  if (!id) return null;
  const type = r.type === "fixed" ? "fixed" : "percent";
  const valueRaw = Number(r.value);
  const value = Number.isFinite(valueRaw) ? valueRaw : 0;
  const assignmentsRaw = Array.isArray(r.assignments) ? r.assignments : [];
  const assignments: DiscountRuleAssignment[] = [];
  const seenAssign = new Set<string>();
  for (const a of assignmentsRaw) {
    if (!a || typeof a !== "object") continue;
    const row = a as Record<string, unknown>;
    const productId = String(row.productId || "").trim();
    if (!productId) continue;
    const variationId =
      row.variationId == null || row.variationId === ""
        ? null
        : String(row.variationId).trim() || null;
    const key = `${productId}::${variationId || ""}`;
    if (seenAssign.has(key)) continue;
    seenAssign.add(key);
    assignments.push({ productId, variationId });
  }
  // Empty selection means no products — never treat as catalog-wide.
  // A rule with zero explicit targets cannot be enabled.
  const enabled = r.enabled === true && assignments.length > 0;
  // Numeric discount badge is always derived from type/value so CMS text
  // cannot drift (e.g. "40% OFF" on a 33% rule). Campaign labels stay freeform.
  const badgeLabel = formatDiscountRuleBadgeLabel({ type, value });
  const preserveInput = opts?.preserveInput === true;
  const rawInternalName = String(r.internalName ?? "");
  const rawDealLabel = String(r.dealLabel ?? "");
  return {
    id,
    internalName: preserveInput
      ? rawInternalName
      : rawInternalName.trim() || "Untitled rule",
    badgeLabel,
    dealLabel: preserveInput ? rawDealLabel : rawDealLabel.trim(),
    type,
    value,
    enabled,
    startsOn: normalizeStoreDateString(
      r.startsOn == null ? null : String(r.startsOn),
    ),
    endsOn: normalizeStoreDateString(
      r.endsOn == null ? null : String(r.endsOn),
    ),
    assignments,
  };
}

export function isDiscountRuleActive(
  rule: DiscountRule,
  today: string = storeTodayDateString(),
): boolean {
  if (!rule.enabled) return false;
  // Explicit targeting only — empty selection never becomes catalog-wide.
  if (!rule.assignments?.length) return false;
  const start = rule.startsOn;
  const end = rule.endsOn;
  if (start && today < start) return false;
  if (end && today > end) return false;
  return true;
}

export function assignmentKey(
  productId: string,
  variationId: string | null | undefined,
): string {
  return `${productId}::${variationId || ""}`;
}

/**
 * Find overlapping active rules for the same sellable target.
 * Whole-product assignments conflict with any other assignment on that product
 * (including specific variations), because parent targets cover all variations.
 */
export function findDiscountAssignmentConflicts(
  rules: DiscountRule[],
  today: string = storeTodayDateString(),
): {
  key: string;
  productId: string;
  variationId: string | null;
  ruleIds: string[];
}[] {
  type Hit = { productId: string; variationId: string | null; ruleId: string };
  const hits: Hit[] = [];
  for (const rule of rules) {
    if (!isDiscountRuleActive(rule, today)) continue;
    if (!rule.assignments.length) continue;
    for (const a of rule.assignments) {
      hits.push({
        productId: a.productId,
        variationId: a.variationId,
        ruleId: rule.id,
      });
    }
  }

  const byProduct = new Map<string, Hit[]>();
  for (const hit of hits) {
    const list = byProduct.get(hit.productId) || [];
    list.push(hit);
    byProduct.set(hit.productId, list);
  }

  const out: {
    key: string;
    productId: string;
    variationId: string | null;
    ruleIds: string[];
  }[] = [];

  for (const [productId, list] of byProduct) {
    const ruleIds = [...new Set(list.map((h) => h.ruleId))];
    if (ruleIds.length < 2) continue;
    const hasWhole = list.some((h) => !h.variationId);
    if (hasWhole) {
      out.push({
        key: assignmentKey(productId, null),
        productId,
        variationId: null,
        ruleIds,
      });
      continue;
    }
    const byVar = new Map<string, string[]>();
    for (const h of list) {
      const vid = h.variationId || "";
      const ids = byVar.get(vid) || [];
      if (!ids.includes(h.ruleId)) ids.push(h.ruleId);
      byVar.set(vid, ids);
    }
    for (const [vid, ids] of byVar) {
      if (ids.length < 2) continue;
      out.push({
        key: assignmentKey(productId, vid || null),
        productId,
        variationId: vid || null,
        ruleIds: ids,
      });
    }
  }
  return out;
}

/**
 * Whether a saved assignment targets this sellable SKU.
 *
 * - Explicit variationId → only that variation (siblings stay unaffected).
 * - Parent assignment (variationId null) → whole product: simple SKU and every
 *   variation of that product. Empty assignment lists never match anything.
 */
export function assignmentMatchesSku(
  assignment: DiscountRuleAssignment,
  productId: string,
  variationId: string | null,
): boolean {
  if (assignment.productId !== productId) return false;
  if (assignment.variationId) {
    return assignment.variationId === (variationId || null);
  }
  // Whole-product target.
  return true;
}

/**
 * Eligible active rules for a SKU. Returns [] when conflict (2+) or none.
 * Callers should treat length !== 1 as "do not apply".
 * Empty rule.assignments ⇒ no products (never catalog-wide).
 */
export function findEligibleRulesForSku(
  rules: DiscountRule[],
  productId: string,
  variationId: string | null,
  today: string = storeTodayDateString(),
): DiscountRule[] {
  const matches = rules.filter((rule) => {
    if (!isDiscountRuleActive(rule, today)) return false;
    if (!rule.assignments.length) return false;
    return rule.assignments.some((a) =>
      assignmentMatchesSku(a, productId, variationId),
    );
  });
  return matches;
}

/**
 * Apply a product-level (whole-product) rule assignment change.
 * Removes any whole-product assignment for `productId` from every rule, then
 * adds it to `assignToRuleId` when set. Variation-specific rows are preserved.
 * Used by ProductForm so clearing “Assigned rule” actually drops the discount.
 */
export function applyWholeProductDiscountAssignment(
  rules: DiscountRule[],
  productId: string,
  assignToRuleId: string | null,
): DiscountRule[] {
  const pid = String(productId || "").trim();
  if (!pid) return rules;
  const targetId = assignToRuleId ? String(assignToRuleId).trim() : "";
  return rules.map((rule) => {
    const without = rule.assignments.filter(
      (a) => !(a.productId === pid && a.variationId == null),
    );
    if (targetId && rule.id === targetId) {
      return {
        ...rule,
        assignments: [...without, { productId: pid, variationId: null }],
      };
    }
    return { ...rule, assignments: without };
  });
}

/** Counts for admin “Applies to N products / N variations”. */
export function countDiscountRuleTargets(rule: Pick<DiscountRule, "assignments">): {
  productCount: number;
  variationCount: number;
  wholeProductCount: number;
} {
  const products = new Set<string>();
  let variationCount = 0;
  let wholeProductCount = 0;
  for (const a of rule.assignments) {
    products.add(a.productId);
    if (a.variationId) variationCount += 1;
    else wholeProductCount += 1;
  }
  return {
    productCount: products.size,
    variationCount,
    wholeProductCount,
  };
}

/**
 * Numeric discount badge from the configured type/value.
 * Never trust free-typed badge text for the percent/amount figure.
 */
export function formatDiscountRuleBadgeLabel(
  rule: Pick<DiscountRule, "type" | "value">,
): string {
  if (rule.type === "percent") {
    const v = Math.round(Number(rule.value));
    if (!Number.isFinite(v) || v < 1 || v > 99) return "";
    return `${v}% OFF`;
  }
  const v = Math.round(Number(rule.value));
  if (!Number.isFinite(v) || v <= 0) return "";
  return `Rs ${v.toLocaleString("en-PK")} OFF`;
}

export function computeRuleSalePrice(
  base: number,
  rule: Pick<DiscountRule, "type" | "value">,
): { price: number | null; error?: string } {
  if (!Number.isFinite(base) || base <= 0) {
    return { price: null, error: "Invalid base price." };
  }
  const value = rule.value;
  if (!Number.isFinite(value)) {
    return { price: null, error: "Invalid discount value." };
  }
  let proposed: number;
  if (rule.type === "percent") {
    if (value < 1 || value > 99) {
      return { price: null, error: "Percent discount must be between 1 and 99." };
    }
    proposed = Math.round(base * (1 - value / 100));
  } else {
    if (value <= 0) {
      return { price: null, error: "Fixed discount must be greater than 0." };
    }
    if (value >= base) {
      return {
        price: null,
        error: "Fixed discount must be less than the base price.",
      };
    }
    proposed = Math.round(base - value);
  }
  if (!Number.isFinite(proposed) || proposed < 0) {
    return { price: null, error: "Resulting price would be invalid." };
  }
  if (proposed >= base) {
    return { price: null, error: "Discount does not reduce the price." };
  }
  return { price: proposed };
}

export function validateDiscountRuleFields(
  rule: Pick<DiscountRule, "type" | "value" | "internalName" | "assignments" | "enabled">,
): string | null {
  if (!rule.internalName.trim()) return "Internal name is required.";
  if (rule.type === "percent") {
    if (!Number.isFinite(rule.value) || rule.value < 1 || rule.value > 99) {
      return "Percent discount must be between 1 and 99.";
    }
  } else if (!Number.isFinite(rule.value) || rule.value <= 0) {
    return "Fixed discount must be greater than 0.";
  }
  if (rule.enabled && (!rule.assignments || rule.assignments.length === 0)) {
    return "Assign at least one product or variation before enabling.";
  }
  return null;
}

/** True when the sellable row should not receive a discount rule. */
export function isDiscountTargetUnavailable(input: {
  available?: boolean;
  stockStatus?: string;
  enabled?: boolean;
  stockQuantity?: number | null;
}): boolean {
  if (input.enabled === false) return true;
  if (input.available === false) return true;
  const status = String(input.stockStatus || "").toLowerCase();
  if (status === "outofstock" || status === "out_of_stock" || status === "out-of-stock") {
    return true;
  }
  if (
    input.stockQuantity != null &&
    Number.isFinite(input.stockQuantity) &&
    input.stockQuantity <= 0
  ) {
    return true;
  }
  return false;
}
