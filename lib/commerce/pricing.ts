import { getProductById } from "@/content/products";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { getCmsProductById, toStorefrontProduct } from "@/lib/cms/products";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "@/lib/commerce/effective-pricing";
import {
  findSizeVariation,
  isVariationPurchasable,
  parseSizeVariantKey,
  productHasSizeVariations,
  sizeVariantKey,
} from "@/lib/commerce/size-variations";
import {
  buyerBabyAgeLineKey,
  normalizeBuyerBabyAge,
  type CartBuyerBabyAge,
} from "@/lib/cart-buyer-age";
import type { Product } from "@/content/products";

/** Prefer live CMS row by id so checkout is not stuck on catalog-routing cache. */
function resolveCartProduct(productId: string): Product | undefined {
  try {
    const cms = getCmsProductById(productId);
    if (cms && cms.status === "published") return toStorefrontProduct(cms);
  } catch {
    // CMS/DB unavailable — fall through to catalog helpers.
  }
  return getProductById(productId);
}

export type CartLineInput = {
  productId: string;
  quantity: number;
  variantKey?: string;
  /** Customer-entered intended baby age — required at checkout; never inferred. */
  buyerBabyAge?: CartBuyerBabyAge | null;
  /** Client-claimed unit price — ignored for totals; used only to detect tampering. */
  claimedUnitPrice?: number | null;
};

export type PricedLine = {
  productId: string;
  productSlug: string;
  productName: string;
  sku: string | null;
  variantKey: string;
  variantLabel: string | null;
  /** Present on new checkouts; may be null on legacy order rows. */
  buyerBabyAge: CartBuyerBabyAge | null;
  quantity: number;
  unitPricePkr: number;
  lineTotalPkr: number;
  available: boolean;
  image: string;
  discountRuleId?: string | null;
  discountBadge?: string | null;
};

export type CartValidationResult = {
  ok: boolean;
  lines: PricedLine[];
  subtotalPkr: number;
  errors: string[];
  tamperDetected: boolean;
};

function parseLegacyVariantLabel(variantKey: string): string | null {
  if (!variantKey) return null;
  if (parseSizeVariantKey(variantKey)) return null;
  try {
    const parsed = JSON.parse(variantKey) as Record<string, string>;
    const parts = Object.entries(parsed).map(([k, v]) => `${k}: ${v}`);
    return parts.length ? parts.join(", ") : null;
  } catch {
    return variantKey;
  }
}

/** Authoritative cart pricing from CMS/catalog. Never trusts client prices. */
export function validateCartLines(inputs: CartLineInput[]): CartValidationResult {
  const errors: string[] = [];
  let tamperDetected = false;
  const lines: PricedLine[] = [];
  const rules = getDiscountRulesPayload().rules;

  for (const input of inputs) {
    const qty = Math.floor(Number(input.quantity));
    if (!input.productId || !Number.isFinite(qty) || qty < 1) {
      errors.push("Invalid cart line.");
      continue;
    }
    if (qty > 99) {
      errors.push(`Quantity for ${input.productId} exceeds the limit of 99.`);
      continue;
    }

    const product = resolveCartProduct(input.productId);
    if (!product) {
      errors.push(`Product ${input.productId} is no longer available.`);
      continue;
    }

    const variations = product.sizeVariations || [];
    const hasSizes = productHasSizeVariations(variations);
    const variantKey = input.variantKey || "";
    let unit: number | null = null;
    let sku = product.sku;
    let variantLabel: string | null = null;
    let lineAvailable = product.available;
    let discountRuleId: string | null = null;
    let discountBadge: string | null = null;

    if (hasSizes) {
      const variationId = parseSizeVariantKey(variantKey);
      if (!variationId) {
        errors.push(`Select a size for ${product.name}.`);
        continue;
      }
      const variation = findSizeVariation(variations, variationId);
      if (!variation) {
        errors.push(`Selected size for ${product.name} is no longer available.`);
        continue;
      }
      if (!isVariationPurchasable(variation)) {
        errors.push(`${product.name} (${variation.sizeLabel}) is currently out of stock.`);
        lineAvailable = false;
      } else if (qty > variation.stockQuantity) {
        errors.push(
          `Only ${variation.stockQuantity} left for ${product.name} (${variation.sizeLabel}).`,
        );
        lineAvailable = false;
      }
      const effective = resolveEffectiveVariationPrice(
        variation,
        {
          id: product.id,
          saleStartsAt: product.saleStartsAt,
          saleEndsAt: product.saleEndsAt,
        },
        { rules, productId: product.id, variationId: variation.id },
      );
      unit = effective.price;
      discountRuleId = effective.discountRuleId ?? null;
      discountBadge = effective.badgeLabel ?? null;
      sku = variation.sku;
      variantLabel = variation.sizeLabel;
    } else {
      const effective = resolveEffectiveProductPricing(product, {
        rules,
        productId: product.id,
      });
      unit = effective.price;
      discountRuleId = effective.discountRuleId ?? null;
      discountBadge = effective.badgeLabel ?? null;
      variantLabel = parseLegacyVariantLabel(variantKey);
      if (product.stockQuantity != null && qty > product.stockQuantity) {
        errors.push(`Only ${product.stockQuantity} left for ${product.name}.`);
        lineAvailable = false;
      }
      if (!product.available) {
        errors.push(`${product.name} is currently out of stock.`);
        lineAvailable = false;
      }
    }

    if (unit == null || !Number.isFinite(unit)) {
      errors.push(`${product.name} has no catalog price and cannot be checked out.`);
      continue;
    }

    if (
      input.claimedUnitPrice != null &&
      Number.isFinite(input.claimedUnitPrice) &&
      Math.round(input.claimedUnitPrice) !== Math.round(unit)
    ) {
      tamperDetected = true;
      errors.push(`Price mismatch detected for ${product.name}.`);
    }

    const buyerBabyAge = normalizeBuyerBabyAge(input.buyerBabyAge);
    if (!buyerBabyAge) {
      errors.push(
        `Select who you are buying ${product.name} for (baby age, or gift / not sure).`,
      );
      continue;
    }

    lines.push({
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      sku,
      variantKey: hasSizes
        ? sizeVariantKey(parseSizeVariantKey(variantKey)!)
        : variantKey,
      variantLabel,
      buyerBabyAge,
      quantity: qty,
      unitPricePkr: Math.round(unit),
      lineTotalPkr: Math.round(unit) * qty,
      available: lineAvailable,
      image: product.image,
      discountRuleId,
      discountBadge,
    });
  }

  // Merge identical product+variant+buyer-age only
  const merged = new Map<string, PricedLine>();
  for (const line of lines) {
    const key = `${line.productId}::${line.variantKey}::${buyerBabyAgeLineKey(line.buyerBabyAge ?? undefined)}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(99, existing.quantity + line.quantity);
      existing.lineTotalPkr = existing.unitPricePkr * existing.quantity;
    } else {
      merged.set(key, { ...line });
    }
  }

  const finalLines = [...merged.values()];
  const subtotalPkr = finalLines.reduce((s, l) => s + l.lineTotalPkr, 0);
  const ok = errors.length === 0 && finalLines.length > 0;

  return { ok, lines: finalLines, subtotalPkr, errors, tamperDetected };
}
