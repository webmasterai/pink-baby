import {
  cmsAgeFieldsFromSuitability,
  extractVerifiedAgeFromText,
} from "@/lib/baby-age";
import { listCmsProducts, updateCmsProduct } from "@/lib/cms/products";
import type { ContentMigration } from "@/lib/cms/migrations/types";

/**
 * Backfill verified age suitability onto CMS product payloads.
 * Only writes when manufacturer/catalog text contains an explicit marking.
 * Does not invent ages; leaves unspecified products for admin classification.
 */
export const productAgeSuitabilityMigration: ContentMigration = {
  id: "2026-03-19-product-age-suitability",
  description:
    "Backfill verified baby age suitability fields on CMS products from existing manufacturer text.",
  up(ctx) {
    const products = listCmsProducts({ includeArchived: true });
    for (const product of products) {
      if (
        product.ageAllAges ||
        product.ageMinMonths != null ||
        product.ageReviewed
      ) {
        continue;
      }
      const extracted = extractVerifiedAgeFromText({
        name: product.name,
        shortDescription: product.shortDescription,
        description: product.description,
      });
      if (extracted.kind === "unspecified") continue;
      if (ctx.dryRun) continue;
      updateCmsProduct(
        product.id,
        cmsAgeFieldsFromSuitability(extracted),
        "migration",
      );
    }
  },
};
