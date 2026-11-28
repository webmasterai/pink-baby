import type { Product } from "@/content/products-client";
import type { SizeVariation } from "@/lib/commerce/size-variations";
import {
  computeRuleSalePrice,
  findEligibleRulesForSku,
  formatDiscountRuleBadgeLabel,
  isDiscountTargetUnavailable,
} from "@/lib/cms/discount-rules-shared";
import type { DiscountRule } from "@/lib/cms/types";
import {
  normalizeStoreDateString,
  storeTodayDateString,
} from "@/lib/store-time";

export type EffectivePrice = {
  /** Authoritative unit price to charge. */
  price: number | null;
  regularPrice: number | null;
  salePrice: number | null;
  onSale: boolean;
  /** True when stored sale exists but is outside the schedule window. */
  scheduleInactive: boolean;
  /** Discount amount badge from an applied rule (never invented). */
  badgeLabel?: string | null;
  /** Festival / deal name badge from an applied rule (never invented). */
  dealLabel?: string | null;
  discountRuleId?: string | null;
  /** Why a rule was skipped (admin/debug). */
  skipReason?: string | null;
};

export type EffectivePricingOptions = {
  today?: string;
  /** Published (or preview) discount rules. Empty = no rule resolution. */
  rules?: DiscountRule[];
  productId?: string;
  variationId?: string | null;
};

function inSaleWindow(
  startsAt: string | null | undefined,
  endsAt: string | null | undefined,
  today: string,
): boolean {
  const start = normalizeStoreDateString(startsAt?.slice(0, 10) ?? null);
  const end = normalizeStoreDateString(endsAt?.slice(0, 10) ?? null);
  if (start && today < start) return false;
  if (end && today > end) return false;
  return true;
}

function emptyPrice(): EffectivePrice {
  return {
    price: null,
    regularPrice: null,
    salePrice: null,
    onSale: false,
    scheduleInactive: false,
    badgeLabel: null,
    dealLabel: null,
    discountRuleId: null,
    skipReason: null,
  };
}

function tryApplyRule(
  base: number,
  productId: string | undefined,
  variationId: string | null | undefined,
  rules: DiscountRule[] | undefined,
  today: string,
): Pick<
  EffectivePrice,
  | "price"
  | "salePrice"
  | "onSale"
  | "badgeLabel"
  | "dealLabel"
  | "discountRuleId"
  | "skipReason"
> | null {
  if (!productId || !rules?.length) return null;
  const eligible = findEligibleRulesForSku(
    rules,
    productId,
    variationId ?? null,
    today,
  );
  if (eligible.length === 0) return null;
  if (eligible.length > 1) {
    return {
      price: base,
      salePrice: null,
      onSale: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: `Conflicting discount rules: ${eligible.map((r) => r.id).join(", ")}`,
    };
  }
  const rule = eligible[0];
  const computed = computeRuleSalePrice(base, rule);
  if (computed.price == null) {
    return {
      price: base,
      salePrice: null,
      onSale: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: computed.error || "Rule could not compute a sale price.",
    };
  }
  return {
    price: computed.price,
    salePrice: computed.price,
    onSale: true,
    badgeLabel: formatDiscountRuleBadgeLabel(rule) || null,
    dealLabel: rule.dealLabel || null,
    discountRuleId: rule.id,
    skipReason: null,
  };
}

/**
 * Resolve simple-product selling price without mutating stored CMS prices.
 * Order: active stored sale → else single eligible discount rule → else regular.
 */
export function resolveEffectiveProductPricing(
  product: Pick<Product, "pricing"> & {
    id?: string;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
    available?: boolean;
    stockStatus?: string;
    stockQuantity?: number | null;
  },
  todayOrOpts: string | EffectivePricingOptions = storeTodayDateString(),
): EffectivePrice {
  const opts: EffectivePricingOptions =
    typeof todayOrOpts === "string" ? { today: todayOrOpts } : todayOrOpts;
  const today = opts.today ?? storeTodayDateString();
  const pricing = product.pricing;
  if (!pricing) return emptyPrice();

  const regular =
    pricing.regularPrice != null && Number.isFinite(pricing.regularPrice)
      ? Math.round(pricing.regularPrice)
      : pricing.price != null && Number.isFinite(pricing.price)
        ? Math.round(pricing.price)
        : null;
  const sale =
    pricing.salePrice != null && Number.isFinite(pricing.salePrice)
      ? Math.round(pricing.salePrice)
      : null;
  const hasSale =
    pricing.onSale && sale != null && regular != null && sale < regular;

  if (hasSale) {
    const active = inSaleWindow(
      product.saleStartsAt ?? null,
      product.saleEndsAt ?? null,
      today,
    );
    if (!active) {
      // Stored sale inactive — still allow a discount rule on the regular base.
      if (
        isDiscountTargetUnavailable({
          available: product.available,
          stockStatus: product.stockStatus,
          stockQuantity: product.stockQuantity,
        })
      ) {
        return {
          price: regular,
          regularPrice: regular,
          salePrice: sale,
          onSale: false,
          scheduleInactive: true,
          badgeLabel: null,
          dealLabel: null,
          discountRuleId: null,
          skipReason: "Skipped rule: product unavailable or out of stock.",
        };
      }
      const ruleApply = tryApplyRule(
        regular!,
        opts.productId ?? product.id,
        opts.variationId ?? null,
        opts.rules,
        today,
      );
      if (ruleApply?.onSale) {
        return {
          price: ruleApply.price,
          regularPrice: regular,
          salePrice: ruleApply.salePrice,
          onSale: true,
          scheduleInactive: true,
          badgeLabel: ruleApply.badgeLabel,
          dealLabel: ruleApply.dealLabel,
          discountRuleId: ruleApply.discountRuleId,
          skipReason: null,
        };
      }
      return {
        price: regular,
        regularPrice: regular,
        salePrice: sale,
        onSale: false,
        scheduleInactive: true,
        badgeLabel: null,
        dealLabel: null,
        discountRuleId: null,
        skipReason: ruleApply?.skipReason ?? null,
      };
    }
    // Existing sale wins — never stack rules.
    return {
      price: sale,
      regularPrice: regular,
      salePrice: sale,
      onSale: true,
      scheduleInactive: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: "Skipped rule: product already has an active sale price.",
    };
  }

  if (regular == null) return emptyPrice();

  if (
    isDiscountTargetUnavailable({
      available: product.available,
      stockStatus: product.stockStatus,
      stockQuantity: product.stockQuantity,
    })
  ) {
    return {
      price: regular,
      regularPrice: regular,
      salePrice: null,
      onSale: false,
      scheduleInactive: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: "Skipped rule: product unavailable or out of stock.",
    };
  }

  const ruleApply = tryApplyRule(
    regular,
    opts.productId ?? product.id,
    opts.variationId ?? null,
    opts.rules,
    today,
  );
  if (ruleApply) {
    return {
      price: ruleApply.price,
      regularPrice: regular,
      salePrice: ruleApply.salePrice,
      onSale: ruleApply.onSale,
      scheduleInactive: false,
      badgeLabel: ruleApply.badgeLabel,
      dealLabel: ruleApply.dealLabel,
      discountRuleId: ruleApply.discountRuleId,
      skipReason: ruleApply.skipReason,
    };
  }

  return {
    price: regular,
    regularPrice: regular,
    salePrice: null,
    onSale: false,
    scheduleInactive: false,
    badgeLabel: null,
    dealLabel: null,
    discountRuleId: null,
    skipReason: null,
  };
}

/**
 * Variation price with optional compareAtPrice strikethrough.
 * Schedule is inherited from the parent product sale window.
 * Discount rules apply only when no active compareAt sale.
 */
export function resolveEffectiveVariationPrice(
  variation: SizeVariation,
  parent: {
    id?: string;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
  },
  todayOrOpts: string | EffectivePricingOptions = storeTodayDateString(),
): EffectivePrice {
  const opts: EffectivePricingOptions =
    typeof todayOrOpts === "string" ? { today: todayOrOpts } : todayOrOpts;
  const today = opts.today ?? storeTodayDateString();

  const price = Math.round(variation.price);
  const compare =
    variation.compareAtPrice != null &&
    Number.isFinite(variation.compareAtPrice)
      ? Math.round(variation.compareAtPrice)
      : null;
  const hasDiscount = compare != null && compare > price;

  if (hasDiscount) {
    const active = inSaleWindow(
      parent.saleStartsAt ?? null,
      parent.saleEndsAt ?? null,
      today,
    );
    if (!active) {
      if (
        isDiscountTargetUnavailable({
          enabled: variation.enabled,
          stockQuantity: variation.stockQuantity,
        })
      ) {
        return {
          price: compare,
          regularPrice: compare,
          salePrice: price,
          onSale: false,
          scheduleInactive: true,
          badgeLabel: null,
          dealLabel: null,
          discountRuleId: null,
          skipReason: "Skipped rule: variation unavailable or out of stock.",
        };
      }
      const ruleApply = tryApplyRule(
        compare,
        opts.productId ?? parent.id,
        opts.variationId ?? variation.id,
        opts.rules,
        today,
      );
      if (ruleApply?.onSale) {
        return {
          price: ruleApply.price,
          regularPrice: compare,
          salePrice: ruleApply.salePrice,
          onSale: true,
          scheduleInactive: true,
          badgeLabel: ruleApply.badgeLabel,
          dealLabel: ruleApply.dealLabel,
          discountRuleId: ruleApply.discountRuleId,
          skipReason: null,
        };
      }
      return {
        price: compare,
        regularPrice: compare,
        salePrice: price,
        onSale: false,
        scheduleInactive: true,
        badgeLabel: null,
        dealLabel: null,
        discountRuleId: null,
        skipReason: ruleApply?.skipReason ?? null,
      };
    }
    return {
      price,
      regularPrice: compare,
      salePrice: price,
      onSale: true,
      scheduleInactive: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: "Skipped rule: variation already has an active sale price.",
    };
  }

  if (
    isDiscountTargetUnavailable({
      enabled: variation.enabled,
      stockQuantity: variation.stockQuantity,
    })
  ) {
    return {
      price,
      regularPrice: price,
      salePrice: null,
      onSale: false,
      scheduleInactive: false,
      badgeLabel: null,
      dealLabel: null,
      discountRuleId: null,
      skipReason: "Skipped rule: variation unavailable or out of stock.",
    };
  }

  const ruleApply = tryApplyRule(
    price,
    opts.productId ?? parent.id,
    opts.variationId ?? variation.id,
    opts.rules,
    today,
  );
  if (ruleApply) {
    return {
      price: ruleApply.price,
      regularPrice: price,
      salePrice: ruleApply.salePrice,
      onSale: ruleApply.onSale,
      scheduleInactive: false,
      badgeLabel: ruleApply.badgeLabel,
      dealLabel: ruleApply.dealLabel,
      discountRuleId: ruleApply.discountRuleId,
      skipReason: ruleApply.skipReason,
    };
  }

  return {
    price,
    regularPrice: price,
    salePrice: null,
    onSale: false,
    scheduleInactive: false,
    badgeLabel: null,
    dealLabel: null,
    discountRuleId: null,
    skipReason: null,
  };
}
