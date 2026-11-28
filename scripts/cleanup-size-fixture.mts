/**
 * Removes only the verification fixture product and its related test order(s).
 * Does not touch real catalog products or customer orders.
 */
import { getDb, resetDbConnection } from "../lib/db.ts";
import { ensureCmsReady } from "../lib/cms/runtime.ts";

const FIXTURE_SLUG = "fixture-size-verify-ui";
const FIXTURE_SKU_PREFIX = "FIX-UI-";
const VERIFY_EMAIL = "verify-fixture@example.com";

resetDbConnection();
ensureCmsReady();
const db = getDb();

const product = db
  .prepare(`SELECT id, slug, name, sku FROM cms_products WHERE slug = ?`)
  .get(FIXTURE_SLUG) as
  | { id: string; slug: string; name: string; sku: string | null }
  | undefined;

const ordersByEmail = db
  .prepare(
    `SELECT id, reference, customer_email, customer_name
     FROM orders WHERE lower(customer_email) = lower(?)`,
  )
  .all(VERIFY_EMAIL) as Array<{
  id: string;
  reference: string;
  customer_email: string;
  customer_name: string;
}>;

const ordersByFixtureItems = product
  ? (db
      .prepare(
        `SELECT DISTINCT o.id, o.reference, o.customer_email, o.customer_name
         FROM orders o
         JOIN order_items i ON i.order_id = o.id
         WHERE i.product_id = ?
            OR i.product_slug = ?
            OR i.sku LIKE ?`,
      )
      .all(product.id, FIXTURE_SLUG, `${FIXTURE_SKU_PREFIX}%`) as Array<{
      id: string;
      reference: string;
      customer_email: string;
      customer_name: string;
    }>)
  : [];

const orderMap = new Map<string, (typeof ordersByEmail)[0]>();
for (const o of [...ordersByEmail, ...ordersByFixtureItems]) {
  orderMap.set(o.id, o);
}

// Only delete orders that are clearly verification-related.
const safeOrders = [...orderMap.values()].filter(
  (o) =>
    o.customer_email.toLowerCase() === VERIFY_EMAIL ||
    o.customer_name.toLowerCase().includes("verify fixture") ||
    (o.customer_email.toLowerCase().includes("fixture") &&
      o.customer_name.toLowerCase().includes("verify")),
);

const report: Record<string, unknown> = {
  productFound: !!product,
  product,
  ordersMatched: [...orderMap.values()].map((o) => o.reference),
  ordersDeleted: [] as string[],
  productDeleted: false,
};

db.exec("BEGIN IMMEDIATE");
try {
  for (const order of safeOrders) {
    db.prepare(`DELETE FROM orders WHERE id = ?`).run(order.id);
    (report.ordersDeleted as string[]).push(order.reference);
  }

  if (product) {
    // Cascade removes cms_product_variations; also clear category links if present.
    try {
      db.prepare(`DELETE FROM cms_product_categories WHERE product_id = ?`).run(
        product.id,
      );
    } catch {
      /* table may not exist under that name */
    }
    db.prepare(`DELETE FROM cms_products WHERE id = ?`).run(product.id);
    report.productDeleted = true;
  }

  db.exec("COMMIT");
} catch (err) {
  db.exec("ROLLBACK");
  throw err;
}

const remaining = db
  .prepare(
    `SELECT slug FROM cms_products WHERE slug = ? OR sku LIKE ?`,
  )
  .all(FIXTURE_SLUG, `${FIXTURE_SKU_PREFIX}%`);
const remainingOrders = db
  .prepare(`SELECT reference FROM orders WHERE customer_email = ?`)
  .all(VERIFY_EMAIL);

report.remainingFixtureProducts = remaining;
report.remainingVerifyOrders = remainingOrders;
report.catalogProductCount = (
  db.prepare(`SELECT COUNT(*) AS c FROM cms_products`).get() as { c: number }
).c;
report.orderCount = (
  db.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number }
).c;

console.log(JSON.stringify(report, null, 2));
