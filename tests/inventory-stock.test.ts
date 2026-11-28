import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

/**
 * Stock tests mutate SQLite. Each case runs in an isolated subprocess with its
 * own DATA_DIR (via spawn env) so the developer DB and real catalog stay untouched.
 */
function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-stock");
  fs.mkdirSync(casesDir, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
  const file = path.join(casesDir, `case-${process.pid}-${Date.now()}.mts`);
  fs.writeFileSync(file, scriptBody);
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: path.resolve(dataDir),
      CMS_BOOTSTRAP: "0",
      NODE_ENV: "test",
      // Prevent parent shell leakage from sticky Next build phase.
      NEXT_PHASE: "",
    },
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
      `isolated stock case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("atomic size variation stock", () => {
  it("does not invent sizeVariations on empty CMS products", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct, getCmsProductById } from "../../lib/cms/products.ts";

resetDbConnection();
getDb();
const p = createCmsProduct(
  {
    name: "Fixture Simple Tee",
    slug: "fixture-simple-tee",
    sku: "FIX-SIMPLE-1",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 500, regularPrice: 500, salePrice: null, onSale: false },
  },
  "test-actor",
);
assert.deepEqual(p.sizeVariations, []);
assert.equal(p.stockQuantity, null);
const again = getCmsProductById(p.id)!;
assert.deepEqual(again.sizeVariations, []);
console.log("OK empty-variations");
`);
  });

  it("rejects concurrent oversell via conditional stock decrement", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct } from "../../lib/cms/products.ts";
import { createOrder, OrderError } from "../../lib/commerce/orders.ts";
import { sizeVariantKey } from "../../lib/commerce/size-variations.ts";
import { listVariationsForProduct } from "../../lib/commerce/inventory.ts";
import { resetCmsCatalogCache } from "../../content/products.ts";

resetDbConnection();
resetCmsCatalogCache();
getDb();

const product = createCmsProduct(
  {
    name: "Fixture Sized Onesie",
    slug: "fixture-sized-onesie",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 900, regularPrice: 900, salePrice: null, onSale: false },
    sizeVariations: [
      {
        id: "sv_test_s",
        sizeLabel: "0-3M",
        sku: "FIX-ONESIE-03",
        price: 900,
        stockQuantity: 1,
        enabled: true,
      },
    ],
  },
  "test-actor",
);
resetCmsCatalogCache();

const shipping = {
  fullName: "Test Buyer",
  phone: "03001234567",
  email: "buyer@example.com",
  line1: "1 Test Street",
  city: "Lahore",
  province: "Punjab",
};
const enabled = new Set(["order_request"]);
const line = {
  productId: product.id,
  quantity: 1,
  variantKey: sizeVariantKey("sv_test_s"),
  claimedUnitPrice: 900,
  buyerBabyAge: { kind: "months", months: 3 },
};

let success = 0;
let conflicts = 0;
for (let i = 0; i < 2; i++) {
  try {
    createOrder({
      lines: [line],
      shipping,
      paymentMethod: "order_request",
      idempotencyKey: "idem-oversell-" + i,
      enabledPaymentIds: enabled,
    });
    success += 1;
  } catch (err) {
    assert.ok(err instanceof OrderError, String(err));
    conflicts += 1;
  }
}

assert.equal(success, 1, "exactly one order should succeed");
assert.equal(conflicts, 1, "second order should conflict on stock");
const live = listVariationsForProduct(product.id);
assert.equal(live[0]!.stockQuantity, 0);
console.log("OK no-oversell");
`);
  });

  it("idempotent order retry does not double-deduct stock", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct } from "../../lib/cms/products.ts";
import { createOrder } from "../../lib/commerce/orders.ts";
import { sizeVariantKey } from "../../lib/commerce/size-variations.ts";
import {
  listVariationsForProduct,
  orderStockAlreadyDeducted,
} from "../../lib/commerce/inventory.ts";
import { resetCmsCatalogCache } from "../../content/products.ts";

resetDbConnection();
resetCmsCatalogCache();
getDb();

const product = createCmsProduct(
  {
    name: "Fixture Retry Bib",
    slug: "fixture-retry-bib",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 400, regularPrice: 400, salePrice: null, onSale: false },
    sizeVariations: [
      {
        id: "sv_retry_m",
        sizeLabel: "3-6M",
        sku: "FIX-BIB-36",
        price: 400,
        stockQuantity: 5,
        enabled: true,
      },
    ],
  },
  "test-actor",
);
resetCmsCatalogCache();

const shipping = {
  fullName: "Retry Buyer",
  phone: "03007654321",
  email: "retry@example.com",
  line1: "2 Test Street",
  city: "Karachi",
  province: "Sindh",
};
const enabled = new Set(["order_request"]);
const key = "idem-retry-same-key";
const input = {
  lines: [
    {
      productId: product.id,
      quantity: 2,
      variantKey: sizeVariantKey("sv_retry_m"),
      claimedUnitPrice: 400,
      buyerBabyAge: { kind: "gift_or_unsure" },
    },
  ],
  shipping,
  paymentMethod: "order_request",
  idempotencyKey: key,
  enabledPaymentIds: enabled,
};

const first = createOrder(input);
const second = createOrder(input);
assert.equal(first.reference, second.reference);
assert.equal(orderStockAlreadyDeducted(first.id), true);
const live = listVariationsForProduct(product.id);
assert.equal(live[0]!.stockQuantity, 3);
console.log("OK idempotent-retry");
`);
  });

  it("CMS save with stale stockVersion cannot overwrite order-deducted stock", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct, updateCmsProduct, getCmsProductById } from "../../lib/cms/products.ts";
import { createOrder } from "../../lib/commerce/orders.ts";
import { sizeVariantKey } from "../../lib/commerce/size-variations.ts";
import { listVariationsForProduct } from "../../lib/commerce/inventory.ts";
import { resetCmsCatalogCache } from "../../content/products.ts";

resetDbConnection();
resetCmsCatalogCache();
getDb();

const product = createCmsProduct(
  {
    name: "Fixture CMS Race",
    slug: "fixture-cms-race",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 700, regularPrice: 700, salePrice: null, onSale: false },
    sizeVariations: [
      {
        id: "sv_race_s",
        sizeLabel: "0-3M",
        sku: "FIX-RACE-03",
        price: 700,
        stockQuantity: 3,
        enabled: true,
      },
    ],
  },
  "test-actor",
);
resetCmsCatalogCache();
const loadedVersion = product.stockVersion;

createOrder({
  lines: [{
    productId: product.id,
    quantity: 1,
    variantKey: sizeVariantKey("sv_race_s"),
    claimedUnitPrice: 700,
    buyerBabyAge: { kind: "months", months: 0 },
  }],
  shipping: {
    fullName: "Race Buyer",
    phone: "03005556666",
    email: "race@example.com",
    line1: "9 Test Street",
    city: "Lahore",
    province: "Punjab",
  },
  paymentMethod: "order_request",
  idempotencyKey: "idem-cms-race",
  enabledPaymentIds: new Set(["order_request"]),
});

assert.equal(listVariationsForProduct(product.id)[0]!.stockQuantity, 2);

let rejected = false;
try {
  updateCmsProduct(
    product.id,
    {
      sizeVariations: [
        {
          id: "sv_race_s",
          sizeLabel: "0-3M",
          sku: "FIX-RACE-03",
          price: 700,
          stockQuantity: 3,
          enabled: true,
        },
      ],
    },
    "test-actor",
    { expectedStockVersion: loadedVersion },
  );
} catch (err) {
  rejected = (err as { status?: number }).status === 409;
}
assert.equal(rejected, true);
assert.equal(listVariationsForProduct(product.id)[0]!.stockQuantity, 2);
assert.equal(getCmsProductById(product.id)!.stockVersion > loadedVersion, true);
console.log("OK cms-no-overwrite");
`);
  });

  it("bulk stock preview is required and only touches selected rows", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct } from "../../lib/cms/products.ts";
import { previewBulkStock, applyBulkStock } from "../../lib/commerce/bulk-stock.ts";
import { listVariationsForProduct } from "../../lib/commerce/inventory.ts";
import { resetCmsCatalogCache } from "../../content/products.ts";

resetDbConnection();
resetCmsCatalogCache();
getDb();

const a = createCmsProduct(
  {
    name: "Fixture Bulk A",
    slug: "fixture-bulk-a",
    status: "published",
    available: true,
    stockQuantity: 5,
    pricing: { currency: "PKR", price: 100, regularPrice: 100, salePrice: null, onSale: false },
    sizeVariations: [],
  },
  "test-actor",
);
const b = createCmsProduct(
  {
    name: "Fixture Bulk B",
    slug: "fixture-bulk-b",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 200, regularPrice: 200, salePrice: null, onSale: false },
    sizeVariations: [
      { id: "sv_bulk_m", sizeLabel: "3-6M", sku: "FIX-BULK-M", price: 200, stockQuantity: 8, enabled: true },
    ],
  },
  "test-actor",
);

const targets = [
  { productId: a.id, mode: "set", value: 2 },
  { productId: b.id, variationId: "sv_bulk_m", mode: "adjust", value: -3 },
];
const preview = previewBulkStock(targets);
assert.equal(preview.applicableCount, 2);
assert.equal(preview.lines[0]!.after, 2);
assert.equal(preview.lines[1]!.after, 5);

let staleRejected = false;
try {
  applyBulkStock(targets, "not-the-token", "test-actor");
} catch (err) {
  staleRejected = (err as { status?: number }).status === 409;
}
assert.equal(staleRejected, true);

applyBulkStock(targets, preview.previewToken, "test-actor");
const { getCmsProductById } = await import("../../lib/cms/products.ts");
assert.equal(getCmsProductById(a.id)!.stockQuantity, 2);
assert.equal(listVariationsForProduct(b.id)[0]!.stockQuantity, 5);
console.log("OK bulk-preview-selected-only");
`);
  });

  it("tracks simple-product numeric stock without fabricating catalog sizes", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct, getCmsProductById } from "../../lib/cms/products.ts";
import { createOrder, OrderError } from "../../lib/commerce/orders.ts";
import { resetCmsCatalogCache } from "../../content/products.ts";

resetDbConnection();
resetCmsCatalogCache();
getDb();

const product = createCmsProduct(
  {
    name: "Fixture Tracked Pacifier",
    slug: "fixture-tracked-pacifier",
    sku: "FIX-PAC-1",
    status: "published",
    available: true,
    stockQuantity: 1,
    pricing: { currency: "PKR", price: 250, regularPrice: 250, salePrice: null, onSale: false },
    sizeVariations: [],
  },
  "test-actor",
);
resetCmsCatalogCache();
assert.deepEqual(product.sizeVariations, []);
assert.equal(product.stockQuantity, 1);

const shipping = {
  fullName: "Stock Buyer",
  phone: "03001112222",
  email: "stock@example.com",
  line1: "3 Test Street",
  city: "Islamabad",
  province: "Islamabad",
};
const enabled = new Set(["order_request"]);

createOrder({
  lines: [{
    productId: product.id,
    quantity: 1,
    claimedUnitPrice: 250,
    buyerBabyAge: { kind: "months", months: 6 },
  }],
  shipping,
  paymentMethod: "order_request",
  idempotencyKey: "idem-simple-1",
  enabledPaymentIds: enabled,
});

const after = getCmsProductById(product.id)!;
assert.equal(after.stockQuantity, 0);
assert.equal(after.available, false);

let threw = false;
try {
  createOrder({
    lines: [{
      productId: product.id,
      quantity: 1,
      claimedUnitPrice: 250,
      buyerBabyAge: { kind: "months", months: 6 },
    }],
    shipping,
    paymentMethod: "order_request",
    idempotencyKey: "idem-simple-2",
    enabledPaymentIds: enabled,
  });
} catch (err) {
  threw = err instanceof OrderError;
}
assert.equal(threw, true);
console.log("OK simple-tracked");
`);
  });
});
