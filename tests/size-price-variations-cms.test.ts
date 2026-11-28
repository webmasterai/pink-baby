import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

/**
 * Size & Price Variations CMS saves through existing sizeVariations on the
 * product record. Isolated DATA_DIR — never invent live catalog sizes.
 */
function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-size-price");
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
      `isolated size-price case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("size & price variations CMS (isolated)", () => {
  it("save → reload keeps ids, prices, stock; cart prices selected size", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { ensureCmsReady } from "../../lib/cms/runtime.ts";
import {
  createCmsProduct,
  getCmsProductById,
  updateCmsProduct,
  toStorefrontProduct,
} from "../../lib/cms/products.ts";
import { sizeVariantKey } from "../../lib/commerce/size-variations.ts";
import { validateCartLines } from "../../lib/commerce/pricing.ts";
import { getDiscountRulesPayload } from "../../lib/cms/discount-rules.ts";
import { resolveEffectiveVariationPrice } from "../../lib/commerce/effective-pricing.ts";

resetDbConnection();
getDb();
ensureCmsReady();

const product = createCmsProduct(
  {
    name: "Fixture Bottle Sizes",
    slug: "fixture-bottle-sizes",
    sku: "FIX-SIZE-PARENT",
    status: "published",
    available: true,
    pricing: {
      currency: "PKR",
      price: 990,
      regularPrice: 990,
      salePrice: null,
      onSale: false,
    },
    // Linked colour/capacity data must survive size-only saves.
    linkedOptionGroups: [
      {
        axis: "capacity",
        label: "Capacity",
        options: [
          { label: "60 ml", slug: "fixture-bottle-sizes" },
          { label: "150 ml", slug: "other-sibling" },
        ],
      },
    ],
    colourVariationsEnabled: false,
    attributes: [
      {
        name: "Material",
        taxonomy: "pa_material",
        hasVariations: false,
        terms: ["PP"],
      },
    ],
  },
  "test-actor",
);

const id60 = "sv_fix_60ml";
const id150 = "sv_fix_150ml";
const id240 = "sv_fix_240ml";

const saved = updateCmsProduct(
  product.id,
  {
    sizeVariations: [
      {
        id: id60,
        sizeLabel: "60 ml",
        sku: "FIX-SIZE-60",
        price: 990,
        stockQuantity: 5,
        enabled: true,
      },
      {
        id: id150,
        sizeLabel: "150 ml",
        sku: "FIX-SIZE-150",
        price: 1100,
        stockQuantity: 3,
        enabled: true,
      },
      {
        id: id240,
        sizeLabel: "240 ml",
        sku: "FIX-SIZE-240",
        price: 1200,
        stockQuantity: 0,
        enabled: true,
      },
    ],
  },
  "test-actor",
  { expectedStockVersion: product.stockVersion },
);

assert.equal(saved.sizeVariations.length, 3);
assert.equal(saved.sizeVariations[0]!.id, id60);
assert.equal(saved.sizeVariations[1]!.price, 1100);

// Size-only style patch must not wipe linked options / attributes / colour gate.
const reloaded = getCmsProductById(product.id)!;
assert.equal(reloaded.linkedOptionGroups?.length, 1);
assert.equal(reloaded.colourVariationsEnabled, false);
assert.equal(reloaded.attributes?.[0]?.name, "Material");
assert.deepEqual(
  reloaded.sizeVariations.map((v) => v.id),
  [id60, id150, id240],
);

const storefront = toStorefrontProduct(reloaded);
const v150 = storefront.sizeVariations.find((v) => v.id === id150)!;
const effective = resolveEffectiveVariationPrice(v150, storefront, {
  rules: getDiscountRulesPayload().rules,
  productId: storefront.id,
  variationId: id150,
});
assert.equal(effective.price, 1100);

const cart = validateCartLines([
  {
    productId: storefront.id,
    quantity: 1,
    variantKey: sizeVariantKey(id150),
    buyerBabyAge: { kind: "months", months: 3 },
  },
]);
assert.equal(cart.ok, true);
assert.equal(cart.lines[0]?.unitPricePkr, 1100);
assert.equal(cart.lines[0]?.variantLabel, "150 ml");

const oos = validateCartLines([
  {
    productId: storefront.id,
    quantity: 1,
    variantKey: sizeVariantKey(id240),
    buyerBabyAge: { kind: "months", months: 3 },
  },
]);
assert.equal(oos.ok, false);

// Simple product (empty sizes) still works after clearing variations.
const cleared = updateCmsProduct(
  product.id,
  { sizeVariations: [] },
  "test-actor",
  { expectedStockVersion: reloaded.stockVersion },
);
assert.equal(cleared.sizeVariations.length, 0);
assert.equal(getCmsProductById(product.id)!.attributes?.[0]?.terms[0], "PP");

console.log("size-price-ok");
`);
  });
});
