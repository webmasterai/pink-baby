import { getDb } from "@/lib/db";
import { listCmsProducts, updateCmsProduct } from "@/lib/cms/products";
import type { ContentMigration } from "@/lib/cms/migrations/types";

function legacyStampFromPayload(
  productId: string,
  createdAt: string,
): string | null {
  const row = getDb()
    .prepare(`SELECT payload_json FROM cms_products WHERE id = ?`)
    .get(productId) as { payload_json: string } | undefined;
  if (row?.payload_json) {
    try {
      const payload = JSON.parse(row.payload_json) as {
        importedAt?: unknown;
        firstPublishedAt?: unknown;
      };
      if (
        typeof payload.firstPublishedAt === "string" &&
        payload.firstPublishedAt.trim()
      ) {
        return payload.firstPublishedAt.trim();
      }
      if (typeof payload.importedAt === "string" && payload.importedAt.trim()) {
        return payload.importedAt.trim();
      }
    } catch {
      // fall through to createdAt
    }
  }
  return createdAt || null;
}

/**
 * Backfill firstPublishedAt for already-published products using reliable
 * existing dates (payload importedAt, else createdAt). Never assigns "today"
 * to the whole catalog. Does not change prices, stock, or categories.
 */
export const firstPublishedAtMigration: ContentMigration = {
  id: "2026-11-20-first-published-at",
  description:
    "Backfill firstPublishedAt from importedAt/createdAt for published products.",
  up(ctx) {
    const products = listCmsProducts({ includeArchived: true });
    for (const product of products) {
      if (product.firstPublishedAt) continue;
      // Only stamp currently published legacy rows. Drafts stay null until
      // first real publish. Archived rows are not storefront-visible.
      if (product.status !== "published") continue;

      const stamp = legacyStampFromPayload(product.id, product.createdAt);
      if (!stamp) continue;
      if (ctx.dryRun) continue;

      updateCmsProduct(product.id, { firstPublishedAt: stamp }, "migration");
    }
  },
};
