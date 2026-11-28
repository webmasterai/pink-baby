import { getDb } from "@/lib/db";
import { getCmsProductById, getCmsProductBySlug } from "@/lib/cms/products";
import { getCatalogProductById, getCatalogProductBySlug } from "@/content/catalog";
import type { RecentPurchasePublic } from "@/lib/commerce/recent-purchases-shared";

export type { RecentPurchasePublic } from "@/lib/commerce/recent-purchases-shared";
export { pathsExcludedFromSalesNotification } from "@/lib/commerce/recent-purchases-shared";

type OrderEligibilityInput = {
  paymentStatus: string;
  status: string;
  paymentMethod: string;
  customerEmail: string;
  notes: string | null;
};

const EXCLUDED_STATUSES = new Set(["cancelled"]);
const EXCLUDED_PAYMENT = new Set(["unpaid", "awaiting_transfer", "pending_provider", "refunded"]);

function looksLikeTestEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  if (!e) return true;
  if (e.endsWith("@example.com") || e.endsWith("@example.org")) return true;
  if (e.startsWith("test@") || e.includes("+test@")) return true;
  if (e.includes("@test.") || e.includes(".test@")) return true;
  return false;
}

function looksLikeTestNotes(notes: string | null): boolean {
  if (!notes) return false;
  return /\b(test|fixture|qa[-_\s]?order)\b/i.test(notes);
}

export function isEligibleRecentPurchaseOrder(
  order: OrderEligibilityInput,
): boolean {
  if (order.paymentStatus !== "paid") return false;
  if (EXCLUDED_PAYMENT.has(order.paymentStatus)) return false;
  if (EXCLUDED_STATUSES.has(order.status)) return false;
  if (order.paymentMethod === "card_test") return false;
  if (looksLikeTestEmail(order.customerEmail)) return false;
  if (looksLikeTestNotes(order.notes)) return false;
  return true;
}

function resolvePublicProductImage(input: {
  productId: string;
  productSlug: string;
}): string {
  try {
    const cms =
      getCmsProductById(input.productId) ||
      getCmsProductBySlug(input.productSlug, { includeDraft: true });
    if (cms?.status === "published" && cms.image) return cms.image;
  } catch {
    // fall through to catalog
  }
  const catalog =
    getCatalogProductById(input.productId) ||
    getCatalogProductBySlug(input.productSlug);
  return catalog?.image || "";
}

function isPublicProductSlug(slug: string): boolean {
  if (!slug.trim()) return false;
  if (/^fixture[-_]/i.test(slug)) return false;
  return true;
}

/**
 * Recent paid purchases for the storefront toast.
 * Returns only public product fields — never customer or order identifiers.
 */
export function listRecentPublicPurchases(opts?: {
  limit?: number;
}): RecentPurchasePublic[] {
  const limit = Math.min(40, Math.max(1, opts?.limit ?? 20));
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         oi.product_id AS productId,
         oi.product_slug AS productSlug,
         oi.product_name AS productName,
         o.payment_status AS paymentStatus,
         o.status AS status,
         o.payment_method AS paymentMethod,
         o.customer_email AS customerEmail,
         o.notes AS notes,
         o.created_at AS createdAt
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.payment_status = 'paid'
         AND o.status != 'cancelled'
       ORDER BY o.created_at DESC
       LIMIT 80`,
    )
    .all() as Array<{
    productId: string;
    productSlug: string;
    productName: string;
    paymentStatus: string;
    status: string;
    paymentMethod: string;
    customerEmail: string;
    notes: string | null;
    createdAt: string;
  }>;

  const out: RecentPurchasePublic[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (
      !isEligibleRecentPurchaseOrder({
        paymentStatus: row.paymentStatus,
        status: row.status,
        paymentMethod: row.paymentMethod,
        customerEmail: row.customerEmail,
        notes: row.notes,
      })
    ) {
      continue;
    }
    if (!isPublicProductSlug(row.productSlug)) continue;

    const key = `${row.productSlug}:${row.createdAt}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const image = resolvePublicProductImage({
      productId: row.productId,
      productSlug: row.productSlug,
    });
    if (!image) continue;

    out.push({
      productSlug: row.productSlug,
      productName: row.productName,
      image,
    });
    if (out.length >= limit) break;
  }

  return out;
}
