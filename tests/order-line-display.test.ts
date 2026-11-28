import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  orderLineMeta,
  orderLineTitle,
} from "../lib/commerce/order-line-display.ts";

describe("order line display", () => {
  it("formats size and SKU from saved order-line fields", () => {
    assert.equal(
      orderLineMeta({ variantLabel: "0-3M", sku: "FIX-UI-03" }),
      "Size: 0-3M · SKU: FIX-UI-03",
    );
    assert.equal(orderLineMeta({ variantLabel: "3-6M", sku: null }), "Size: 3-6M");
    assert.equal(orderLineMeta({ variantLabel: "", sku: "X" }), "SKU: X");
    assert.equal(orderLineMeta({ variantLabel: null, sku: null }), null);
    assert.equal(
      orderLineMeta({
        variantLabel: "0-3M",
        sku: "FIX-UI-03",
        buyerBabyAge: { kind: "months", months: 0 },
      }),
      "Size: 0-3M · SKU: FIX-UI-03 · For: Newborn (0 months)",
    );
  });

  it("formats title with quantity", () => {
    assert.equal(
      orderLineTitle({
        productName: "FIXTURE Size Verify Onesie (do not sell)",
        quantity: 2,
      }),
      "FIXTURE Size Verify Onesie (do not sell) × 2",
    );
  });
});
