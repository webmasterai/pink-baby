import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "../lib/commerce/effective-pricing.ts";

describe("effective pricing schedule", () => {
  it("falls back to regular price outside the sale window without mutating", () => {
    const product = {
      pricing: {
        currency: "PKR",
        price: 800,
        regularPrice: 1000,
        salePrice: 800,
        onSale: true,
      },
      saleStartsAt: "2026-11-01",
      saleEndsAt: "2026-11-10",
    };
    const active = resolveEffectiveProductPricing(product, "2026-11-05");
    assert.equal(active.onSale, true);
    assert.equal(active.price, 800);
    const expired = resolveEffectiveProductPricing(product, "2026-11-20");
    assert.equal(expired.onSale, false);
    assert.equal(expired.price, 1000);
    assert.equal(expired.scheduleInactive, true);
    assert.equal(product.pricing.salePrice, 800);
  });

  it("restores compare-at for variations outside the window", () => {
    const variation = {
      id: "sv1",
      sku: "X",
      sizeLabel: "M",
      price: 700,
      compareAtPrice: 900,
      stockQuantity: 5,
      enabled: true,
    };
    const live = resolveEffectiveVariationPrice(
      variation,
      { saleStartsAt: null, saleEndsAt: null },
      "2026-11-20",
    );
    assert.equal(live.price, 700);
    assert.equal(live.onSale, true);
    const expired = resolveEffectiveVariationPrice(
      variation,
      { saleStartsAt: "2026-01-01", saleEndsAt: "2026-01-02" },
      "2026-11-20",
    );
    assert.equal(expired.price, 900);
    assert.equal(expired.onSale, false);
  });
});

function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-bulk-discount");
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
      `isolated bulk-discount case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("bulk discount apply", () => {
  it("applies to selected targets, skips stacking, audits, preserves stock", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { createCmsProduct, getCmsProductById } from "../../lib/cms/products.ts";
import { previewBulkDiscount, applyBulkDiscount } from "../../lib/commerce/bulk-discount.ts";
import { listAudit } from "../../lib/cms/audit.ts";

resetDbConnection();
ensureCmsSeeded();

const stamp = Date.now();
const simple = createCmsProduct(
  {
    name: "Discount Simple",
    slug: "discount-simple-" + stamp,
    sku: "DISC-S-" + stamp,
    status: "published",
    available: true,
    primaryCategorySlug: "accessories",
    categorySlugs: ["accessories"],
    pricing: {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
    stockQuantity: 10,
    sizeVariations: [],
  },
  "tester",
);

const sized = createCmsProduct(
  {
    name: "Discount Sized",
    slug: "discount-sized-" + stamp,
    sku: "DISC-Z-" + stamp,
    status: "published",
    available: true,
    primaryCategorySlug: "feeding-bottles",
    categorySlugs: ["feeding-bottles"],
    pricing: {
      currency: "PKR",
      price: 2000,
      regularPrice: 2000,
      salePrice: null,
      onSale: false,
    },
    sizeVariations: [
      {
        id: "sv_a",
        sku: "DS-A-" + stamp,
        sizeLabel: "S",
        price: 1500,
        stockQuantity: 4,
        enabled: true,
      },
      {
        id: "sv_b",
        sku: "DS-B-" + stamp,
        sizeLabel: "L",
        price: 1800,
        stockQuantity: 7,
        enabled: true,
      },
    ],
    stockQuantity: null,
  },
  "tester",
);

const applyTargets = [
  { productId: simple.id },
  { productId: sized.id, variationId: "sv_a" },
];
const mode = {
  type: "percent",
  value: 10,
  startsOn: "2026-11-01",
  endsOn: "2026-12-01",
};
const preview = previewBulkDiscount(applyTargets, mode);
assert.equal(preview.applicableCount, 2);

applyBulkDiscount(applyTargets, mode, preview.previewToken, "tester");

const afterSimple = getCmsProductById(simple.id);
assert.equal(afterSimple.pricing.onSale, true);
assert.equal(afterSimple.pricing.salePrice, 900);
assert.equal(afterSimple.pricing.regularPrice, 1000);
assert.equal(afterSimple.stockQuantity, 10);
assert.equal(afterSimple.saleStartsAt, "2026-11-01");

const afterSized = getCmsProductById(sized.id);
const svA = afterSized.sizeVariations.find((v) => v.id === "sv_a");
const svB = afterSized.sizeVariations.find((v) => v.id === "sv_b");
assert.equal(svA.price, 1350);
assert.equal(svA.compareAtPrice, 1500);
assert.equal(svA.stockQuantity, 4);
assert.equal(svB.price, 1800);
assert.equal(svB.compareAtPrice ?? null, null);

const again = previewBulkDiscount(applyTargets, { type: "fixed", value: 50 });
assert.equal(again.applicableCount, 0);
assert.ok(again.lines.every((l) => l.status === "skip"));

let stale = false;
try {
  applyBulkDiscount(
    applyTargets,
    { type: "fixed", value: 50 },
    "deadbeefdeadbeefdeadbeefdeadbeef",
    "tester",
  );
} catch (e) {
  stale = Boolean(e && e.status === 409);
}
assert.equal(stale, true);

const audits = listAudit(50);
assert.ok(audits.some((a) => a.action === "product.bulk_discount"));
`);
  });
});
