import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  availableFromSizeVariations,
  findSizeVariation,
  isVariationPurchasable,
  normalizeSizeVariations,
  parseSizeVariantKey,
  productHasSizeVariations,
  sizeVariantKey,
  stockStatusFromSizeVariations,
} from "../lib/commerce/size-variations.ts";

describe("sizeVariations helpers", () => {
  it("treats empty array as simple product", () => {
    assert.equal(productHasSizeVariations([]), false);
    assert.equal(productHasSizeVariations(null), false);
    assert.deepEqual(normalizeSizeVariations(undefined), []);
  });

  it("normalizes rows and drops invalid / duplicate SKUs", () => {
    const rows = normalizeSizeVariations(
      [
        { sizeLabel: "0-3M", sku: "abc-1", price: 1000, stockQuantity: 2 },
        { sizeLabel: "3-6M", sku: "ABC-1", price: 1100, stockQuantity: 1 },
        { sizeLabel: "", sku: "x", price: 1 },
        { sizeLabel: "6-12M", sku: "abc-2", price: "1200", stockQuantity: "3", enabled: false },
      ],
      { generateId: () => "fixed-id" },
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0]!.sku, "ABC-1");
    assert.equal(rows[0]!.id, "fixed-id");
    assert.equal(rows[1]!.enabled, false);
    assert.equal(rows[1]!.price, 1200);
    assert.equal(rows[1]!.stockQuantity, 3);
  });

  it("encodes and parses size variant cart keys", () => {
    const key = sizeVariantKey("sv_abc");
    assert.equal(key, "sv:sv_abc");
    assert.equal(parseSizeVariantKey(key), "sv_abc");
    assert.equal(parseSizeVariantKey('{"Color":"Pink"}'), null);
  });

  it("derives availability from purchasable variations only", () => {
    const variations = normalizeSizeVariations([
      { id: "a", sizeLabel: "S", sku: "S1", price: 100, stockQuantity: 0, enabled: true },
      { id: "b", sizeLabel: "M", sku: "M1", price: 100, stockQuantity: 2, enabled: false },
      { id: "c", sizeLabel: "L", sku: "L1", price: 100, stockQuantity: 1, enabled: true },
    ]);
    assert.equal(availableFromSizeVariations(variations), true);
    assert.equal(stockStatusFromSizeVariations(variations), "instock");
    assert.equal(isVariationPurchasable(findSizeVariation(variations, "a")), false);
    assert.equal(isVariationPurchasable(findSizeVariation(variations, "c")), true);
  });
});
