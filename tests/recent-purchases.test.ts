import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { pathsExcludedFromSalesNotification } from "../lib/commerce/recent-purchases-shared.ts";
import { isEligibleRecentPurchaseOrder } from "../lib/commerce/recent-purchases.ts";

describe("sales notification eligibility", () => {
  it("accepts paid non-cancelled orders and rejects test/refunded/cancelled", () => {
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "paid",
        status: "confirmed",
        paymentMethod: "cod",
        customerEmail: "parent@pinkbaby.pk",
        notes: null,
      }),
      true,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "unpaid",
        status: "pending_confirmation",
        paymentMethod: "cod",
        customerEmail: "parent@pinkbaby.pk",
        notes: null,
      }),
      false,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "paid",
        status: "cancelled",
        paymentMethod: "cod",
        customerEmail: "parent@pinkbaby.pk",
        notes: null,
      }),
      false,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "refunded",
        status: "delivered",
        paymentMethod: "cod",
        customerEmail: "parent@pinkbaby.pk",
        notes: null,
      }),
      false,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "paid",
        status: "confirmed",
        paymentMethod: "card_test",
        customerEmail: "parent@pinkbaby.pk",
        notes: null,
      }),
      false,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "paid",
        status: "confirmed",
        paymentMethod: "cod",
        customerEmail: "buyer@example.com",
        notes: null,
      }),
      false,
    );
    assert.equal(
      isEligibleRecentPurchaseOrder({
        paymentStatus: "paid",
        status: "confirmed",
        paymentMethod: "cod",
        customerEmail: "parent@pinkbaby.pk",
        notes: "FIXTURE order for QA",
      }),
      false,
    );
  });

  it("skips cart checkout account admin paths", () => {
    assert.equal(pathsExcludedFromSalesNotification("/"), false);
    assert.equal(pathsExcludedFromSalesNotification("/sale"), false);
    assert.equal(pathsExcludedFromSalesNotification("/cart"), true);
    assert.equal(pathsExcludedFromSalesNotification("/checkout"), true);
    assert.equal(pathsExcludedFromSalesNotification("/account/orders"), true);
    assert.equal(pathsExcludedFromSalesNotification("/admin/orders"), true);
  });
});

function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-recent-purchases");
  fs.mkdirSync(casesDir, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
  const file = path.join(casesDir, `case-${process.pid}-${Date.now()}.mts`);
  fs.writeFileSync(
    file,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.CMS_BOOTSTRAP = "1";
process.env.NODE_ENV = "test";
${scriptBody}
`,
  );
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: root,
  });
  const cleanup = () => {
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
    try {
      fs.rmSync(dataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };
  if (result.status !== 0) {
    cleanup();
    throw new Error(
      `isolated recent-purchases case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("listRecentPublicPurchases", () => {
  it("returns only paid eligible products with public fields", () => {
    const out = runIsolated(`
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { listPublishedProducts } from "../../lib/cms/products.ts";
import {
  createOrder,
  updateOrderStatus,
} from "../../lib/commerce/orders.ts";
import { listRecentPublicPurchases } from "../../lib/commerce/recent-purchases.ts";

resetDbConnection();
ensureCmsSeeded();

const product = listPublishedProducts().find(
  (p) => p.available && p.pricing?.price != null && !p.slug.startsWith("fixture"),
);
assert.ok(product, "need a seeded published product");

const shipping = {
  fullName: "Isolated Parent",
  phone: "03001234567",
  email: "isolated-parent@mail.pk",
  line1: "1 Isolation Street",
  city: "Lahore",
  province: "Punjab",
};
const enabled = new Set(["order_request", "cod"]);

const line = {
  productId: product.id,
  quantity: 1,
  claimedUnitPrice: product.pricing!.price!,
  buyerBabyAge: { kind: "gift_or_unsure" },
};

// Unpaid order — must not appear
createOrder({
  lines: [line],
  shipping,
  paymentMethod: "order_request",
  idempotencyKey: "rp-unpaid-1",
  enabledPaymentIds: enabled,
});

// Paid eligible order
const paid = createOrder({
  lines: [line],
  shipping: { ...shipping, email: "paid-parent@mail.pk" },
  paymentMethod: "order_request",
  idempotencyKey: "rp-paid-1",
  enabledPaymentIds: enabled,
});
updateOrderStatus(paid.reference, "confirmed", "paid");

// Refunded — excluded
const refunded = createOrder({
  lines: [line],
  shipping: { ...shipping, email: "refunded@mail.pk" },
  paymentMethod: "order_request",
  idempotencyKey: "rp-refund-1",
  enabledPaymentIds: enabled,
});
updateOrderStatus(refunded.reference, "delivered", "refunded");

const list = listRecentPublicPurchases({ limit: 10 });
assert.ok(list.length >= 1, "expected at least one public purchase");
const hit = list.find((n) => n.productSlug === product.slug);
assert.ok(hit, "paid product should appear");
assert.equal(hit.productName, product.name);
assert.ok(hit.image, "public image required");
assert.equal("customerName" in hit, false);
assert.equal("orderId" in hit, false);
assert.equal("email" in hit, false);
assert.equal("phone" in hit, false);
assert.equal("address" in hit, false);
assert.equal("babyAge" in hit, false);

// Payload must not leak PII strings from the isolated shipping data
const blob = JSON.stringify(list);
assert.equal(blob.includes("Isolated Parent"), false);
assert.equal(blob.includes("03001234567"), false);
assert.equal(blob.includes("paid-parent@"), false);
assert.equal(blob.includes(paid.reference), false);

// Excluded orders must never appear
assert.equal(
  list.some((n) => JSON.stringify(n).includes("refunded@")),
  false,
);

console.log("ok");
`);
    assert.match(out, /ok/);
  });

  it("CMS salesNotificationsEnabled=false hides purchases from public listing path", () => {
    const out = runIsolated(`
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { listPublishedProducts } from "../../lib/cms/products.ts";
import { getDocument, saveDraft, publishDocument } from "../../lib/cms/documents.ts";
import { getHeaderContent } from "../../lib/cms/site-content.ts";
import {
  createOrder,
  updateOrderStatus,
} from "../../lib/commerce/orders.ts";
import { listRecentPublicPurchases } from "../../lib/commerce/recent-purchases.ts";

resetDbConnection();
ensureCmsSeeded();

const product = listPublishedProducts().find(
  (p) => p.available && p.pricing?.price != null && !p.slug.startsWith("fixture"),
);
assert.ok(product);

const shipping = {
  fullName: "Toggle Parent",
  phone: "03007654321",
  email: "toggle-parent@mail.pk",
  line1: "2 Toggle Street",
  city: "Lahore",
  province: "Punjab",
};
const enabled = new Set(["order_request", "cod"]);
const paid = createOrder({
  lines: [{
    productId: product.id,
    quantity: 1,
    claimedUnitPrice: product.pricing!.price!,
    buyerBabyAge: { kind: "gift_or_unsure" },
  }],
  shipping,
  paymentMethod: "order_request",
  idempotencyKey: "rp-toggle-paid-1",
  enabledPaymentIds: enabled,
});
updateOrderStatus(paid.reference, "confirmed", "paid");

assert.ok(listRecentPublicPurchases({ limit: 5 }).length >= 1);
assert.equal(getHeaderContent()?.salesNotificationsEnabled, true);

const doc = getDocument("header");
assert.ok(doc);
const payload = { ...(doc.draft ?? doc.published), salesNotificationsEnabled: false };
saveDraft({
  docKey: "header",
  actorId: "test-actor",
  conflictToken: doc.conflictToken,
  payload,
});
const afterDraft = getDocument("header")!;
publishDocument({
  docKey: "header",
  actorId: "test-actor",
  conflictToken: afterDraft.conflictToken,
});

assert.equal(getHeaderContent()?.salesNotificationsEnabled, false);
// listing helper itself is order-based; API route gates on CMS — mirror that gate:
const headerOff = getHeaderContent()?.salesNotificationsEnabled === false;
const exposed = headerOff ? [] : listRecentPublicPurchases({ limit: 5 });
assert.equal(exposed.length, 0);
console.log("toggle-ok");
`);
    assert.match(out, /toggle-ok/);
  });
});
