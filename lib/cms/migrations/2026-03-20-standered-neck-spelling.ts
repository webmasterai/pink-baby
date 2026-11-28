import { listCmsProducts, updateCmsProduct } from "@/lib/cms/products";
import type { ContentMigration } from "@/lib/cms/migrations/types";

const TYPO = "STANDERED NECK";
const FIXED = "STANDARD NECK";

function fixSpelling(value: string): string {
  return value.split(TYPO).join(FIXED);
}

function needsFix(value: string | null | undefined): boolean {
  return typeof value === "string" && value.includes(TYPO);
}

/**
 * Correct visible “STANDERED NECK” → “STANDARD NECK” on CMS display fields only.
 * Does not change product IDs, SKUs, slugs, or URLs.
 */
export const standeredNeckSpellingMigration: ContentMigration = {
  id: "2026-03-20-standered-neck-spelling",
  description:
    "Fix STANDERED NECK → STANDARD NECK in CMS product display name/alt/short copy.",
  up(ctx) {
    const products = listCmsProducts({ includeArchived: true });
    for (const product of products) {
      const patch: {
        name?: string;
        imageAlt?: string;
        shortDescription?: string;
        images?: { src: string; alt: string }[];
        seo?: typeof product.seo;
      } = {};

      if (needsFix(product.name)) {
        patch.name = fixSpelling(product.name);
      }
      if (needsFix(product.imageAlt)) {
        patch.imageAlt = fixSpelling(product.imageAlt);
      }
      if (needsFix(product.shortDescription)) {
        patch.shortDescription = fixSpelling(product.shortDescription);
      }

      let imagesChanged = false;
      const nextImages = product.images.map((img) => {
        if (!needsFix(img.alt)) return img;
        imagesChanged = true;
        return { ...img, alt: fixSpelling(img.alt) };
      });
      if (imagesChanged) {
        patch.images = nextImages;
      }

      if (needsFix(product.seo?.title) || needsFix(product.seo?.description)) {
        patch.seo = {
          ...product.seo,
          title: needsFix(product.seo.title)
            ? fixSpelling(product.seo.title)
            : product.seo.title,
          description: needsFix(product.seo.description)
            ? fixSpelling(product.seo.description)
            : product.seo.description,
        };
      }

      if (Object.keys(patch).length === 0) continue;
      if (ctx.dryRun) continue;
      updateCmsProduct(product.id, patch, "migration");
    }
  },
};
