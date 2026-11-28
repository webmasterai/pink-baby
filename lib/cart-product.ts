import type { Product } from "@/content/products-client";
import { getProductById } from "@/content/products-client";
import type { CartItem, CartProductSnapshot } from "@/lib/types";
import {
  findSizeVariation,
  parseSizeVariantKey,
  productHasSizeVariations,
} from "@/lib/commerce/size-variations";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "@/lib/commerce/effective-pricing";
import type { DiscountRule } from "@/lib/cms/types";
import { resolveProductAgeSuitability } from "@/lib/baby-age";

export function snapshotFromProduct(product: Product): CartProductSnapshot {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    image: product.image,
    imageAlt: product.imageAlt,
    available: product.available,
    sku: product.sku,
    pricing: product.pricing
      ? {
          currency: product.pricing.currency,
          price: product.pricing.price,
          regularPrice: product.pricing.regularPrice,
          salePrice: product.pricing.salePrice,
          onSale: product.pricing.onSale,
        }
      : null,
    sizeVariations: (product.sizeVariations || []).map((v) => ({
      id: v.id,
      sku: v.sku,
      sizeLabel: v.sizeLabel,
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      stockQuantity: v.stockQuantity,
      enabled: v.enabled,
    })),
    saleStartsAt: product.saleStartsAt ?? null,
    saleEndsAt: product.saleEndsAt ?? null,
  };
}

function productFromSnapshot(snapshot: CartProductSnapshot): Product {
  return {
    id: snapshot.id,
    slug: snapshot.slug,
    name: snapshot.name,
    categorySlug: "accessories",
    categorySlugs: [],
    image: snapshot.image,
    imageAlt: snapshot.imageAlt,
    images: [{ src: snapshot.image, alt: snapshot.imageAlt }],
    shortDescription: "",
    description: "",
    ageSuitability: resolveProductAgeSuitability({
      name: snapshot.name,
      shortDescription: "",
      description: "",
    }),
    featured: false,
    available: snapshot.available,
    sku: snapshot.sku,
    sourceUrl: "",
    pricing: snapshot.pricing,
    attributes: [],
    stockStatus: snapshot.available ? "instock" : "outofstock",
    sizeVariations: (snapshot.sizeVariations || []).map((v) => ({
      id: v.id,
      sku: v.sku,
      sizeLabel: v.sizeLabel,
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      stockQuantity: v.stockQuantity,
      enabled: v.enabled,
    })),
    stockQuantity: null,
    importedAt: "",
    saleStartsAt: snapshot.saleStartsAt ?? null,
    saleEndsAt: snapshot.saleEndsAt ?? null,
  };
}

/**
 * Resolve cart display product with effective pricing (stored sale or discount rule).
 */
export function resolveCartProduct(
  item: CartItem,
  rules: DiscountRule[] = [],
): Product | null {
  const catalog = getProductById(item.productId);
  const base =
    catalog || (item.snapshot ? productFromSnapshot(item.snapshot) : null);
  if (!base) return null;

  const variationId = parseSizeVariantKey(item.variantKey);
  if (
    variationId &&
    productHasSizeVariations(base.sizeVariations || item.snapshot?.sizeVariations)
  ) {
    const variations = base.sizeVariations?.length
      ? base.sizeVariations
      : item.snapshot?.sizeVariations || [];
    const variation = findSizeVariation(variations, variationId);
    if (variation) {
      const effective = resolveEffectiveVariationPrice(
        {
          id: variation.id,
          sku: variation.sku,
          sizeLabel: variation.sizeLabel,
          price: variation.price,
          compareAtPrice: variation.compareAtPrice ?? null,
          stockQuantity: variation.stockQuantity,
          enabled: variation.enabled,
        },
        {
          id: base.id,
          saleStartsAt: base.saleStartsAt,
          saleEndsAt: base.saleEndsAt,
        },
        { rules, productId: base.id, variationId: variation.id },
      );
      return {
        ...base,
        sizeVariations: variations,
        sku: variation.sku,
        available: variation.enabled && variation.stockQuantity > 0,
        pricing: {
          currency: base.pricing?.currency || "PKR",
          price: effective.price,
          regularPrice: effective.regularPrice,
          salePrice: effective.salePrice,
          onSale: effective.onSale,
        },
      };
    }
  }

  const effective = resolveEffectiveProductPricing(base, {
    rules,
    productId: base.id,
  });
  return {
    ...base,
    pricing: base.pricing
      ? {
          currency: base.pricing.currency,
          price: effective.price,
          regularPrice: effective.regularPrice,
          salePrice: effective.salePrice,
          onSale: effective.onSale,
        }
      : null,
  };
}
