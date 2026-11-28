import type { ContentMigration } from "@/lib/cms/migrations/types";
import { productAgeSuitabilityMigration } from "@/lib/cms/migrations/2026-03-19-product-age-suitability";
import { standeredNeckSpellingMigration } from "@/lib/cms/migrations/2026-03-20-standered-neck-spelling";
import { firstPublishedAtMigration } from "@/lib/cms/migrations/2026-11-20-first-published-at";
import { chromeDiscountDefaultsMigration } from "@/lib/cms/migrations/2026-11-21-chrome-discount-defaults";
import { headerChromeBackgroundMigration } from "@/lib/cms/migrations/2026-11-25-header-chrome-background";
import { contactStripBlueBackgroundMigration } from "@/lib/cms/migrations/2026-11-25-contact-strip-blue-background";
import { contactStripVisibleGradientMigration } from "@/lib/cms/migrations/2026-11-25-contact-strip-visible-gradient";
import { contactStripSoftGradientMigration } from "@/lib/cms/migrations/2026-11-25-contact-strip-soft-gradient";

/**
 * Register content migrations here in ascending order.
 *
 * Code/layout changes ship with the app build — do NOT add a migration for CSS/JS.
 * Live CMS edits are published by editors — do NOT duplicate them here.
 * Only add a migration when a deploy must patch specific stored CMS fields.
 *
 * See docs/CMS-CONTENT-MIGRATIONS.md.
 */
export const contentMigrations: ContentMigration[] = [
  productAgeSuitabilityMigration,
  standeredNeckSpellingMigration,
  firstPublishedAtMigration,
  chromeDiscountDefaultsMigration,
  headerChromeBackgroundMigration,
  contactStripBlueBackgroundMigration,
  contactStripVisibleGradientMigration,
  contactStripSoftGradientMigration,
];
