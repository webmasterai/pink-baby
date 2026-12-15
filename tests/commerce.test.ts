import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateCartLines } from "../lib/commerce/pricing.ts";
import {
  buildOrderWhatsAppMessage,
  buildProductWhatsAppMessage,
  orderWhatsAppHref,
} from "../lib/whatsapp.ts";
import { filterSortPaginate } from "../lib/catalog-query.ts";
import { getAllProducts } from "../content/products.ts";
import { getDiscountRulesPayload } from "../lib/cms/discount-rules.ts";
import { resolveEffectiveProductPricing } from "../lib/commerce/effective-pricing.ts";

function unitPriceFor(product: ReturnType<typeof getAllProducts>[number]): number {
  const rules = getDiscountRulesPayload().rules;
  const effective = resolveEffectiveProductPricing(product, {
    rules,
    productId: product.id,
  });
  return Math.round(effective.price ?? product.pricing!.price!);
}

describe("validateCartLines", () => {
  it("prices from catalog and rejects empty cart semantics", () => {
    const products = getAllProducts().filter((p) => p.available && p.pricing?.price != null);
    assert.ok(products.length > 0);
    const product = products[0]!;
    const unit = unitPriceFor(product);
    const result = validateCartLines([
      {
        productId: product.id,
        quantity: 2,
        claimedUnitPrice: unit,
        buyerBabyAge: { kind: "months", months: 6 },
      },
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.subtotalPkr, unit * 2);
    assert.equal(result.tamperDetected, false);
    assert.equal(result.lines[0]?.buyerBabyAge?.kind, "months");
  });

  it("detects client price tampering", () => {
    const product = getAllProducts().find((p) => p.available && p.pricing?.price != null)!;
    const result = validateCartLines([
      {
        productId: product.id,
        quantity: 1,
        claimedUnitPrice: unitPriceFor(product) + 500,
        buyerBabyAge: { kind: "gift_or_unsure" },
      },
    ]);
    assert.equal(result.tamperDetected, true);
    assert.equal(result.ok, false);
  });

  it("keeps separate lines for different buyer baby ages", () => {
    const product = getAllProducts().find((p) => p.available && p.pricing?.price != null)!;
    const result = validateCartLines([
      {
        productId: product.id,
        quantity: 1,
        buyerBabyAge: { kind: "months", months: 0 },
      },
      {
        productId: product.id,
        quantity: 1,
        buyerBabyAge: { kind: "months", months: 12 },
      },
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.lines.length, 2);
  });

  it("accepts lines without buyer baby age", () => {
    const product = getAllProducts().find((p) => p.available && p.pricing?.price != null)!;
    const result = validateCartLines([
      { productId: product.id, quantity: 1 },
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.lines[0]?.buyerBabyAge, null);
  });
});

describe("whatsapp message", () => {
  it("includes product fields without auto-send semantics", () => {
    const msg = buildProductWhatsAppMessage({
      name: "Test Bottle",
      sku: "SN-1",
      variant: "Color: Pink",
      quantity: 2,
      unitPricePkr: 1200,
      productUrl: "http://localhost:3000/product/test",
    });
    assert.match(msg, /Test Bottle/);
    assert.match(msg, /SN-1/);
    assert.match(msg, /Quantity: 2/);
    assert.match(msg, /Rs 1,200/);
  });

  it("builds saved-order WhatsApp link with configured number and order details", () => {
    const order = {
      reference: "PB-20261215-ABC123",
      customerName: "Ayesha Khan",
      customerPhone: "+92 300 1234567",
      paymentMethod: "cod",
      totalPkr: 2400,
      shippingPkr: 0,
      shippingJson: JSON.stringify({
        line1: "House 12, Street 4",
        city: "Lahore",
        province: "Punjab",
      }),
      items: [
        {
          productName: "Pink Baby Bottle",
          sku: "PB-101",
          variantLabel: "250ml",
          quantity: 2,
          lineTotalPkr: 2400,
        },
      ],
    };
    const msg = buildOrderWhatsAppMessage(order);
    assert.match(msg, /PB-20261215-ABC123/);
    assert.match(msg, /Ayesha Khan/);
    assert.match(msg, /\+92 300 1234567/);
    assert.match(msg, /Pink Baby Bottle/);
    assert.match(msg, /Rs 2,400/);

    const href = orderWhatsAppHref(order, "+92 323 6074124");
    assert.ok(href.startsWith("https://wa.me/923236074124?text="));
    assert.match(decodeURIComponent(href), /PB-20261215-ABC123/);
    assert.match(msg, /Payment: Cash on delivery/);

    const unknownDeliveryMsg = buildOrderWhatsAppMessage({
      ...order,
      paymentMethod: "order_request",
      subtotalPkr: 2400,
      deliveryUnknown: true,
    });
    assert.match(unknownDeliveryMsg, /Payment: Order request/);
    assert.match(unknownDeliveryMsg, /Delivery charges: To be confirmed/);
    assert.match(unknownDeliveryMsg, /Subtotal \(excluding delivery\): Rs 2,400/);
    assert.ok(!unknownDeliveryMsg.includes("\nTotal:"));
  });
});

describe("catalog query", () => {
  it("paginates and sorts by price", () => {
    const page = filterSortPaginate(getAllProducts(), {
      sort: "price-asc",
      page: 1,
      pageSize: 12,
      availability: "in-stock",
    });
    assert.ok(page.items.length <= 12);
    assert.ok(page.total >= page.items.length);
    for (let i = 1; i < page.items.length; i++) {
      const prev = page.items[i - 1]!.pricing?.price ?? Infinity;
      const curr = page.items[i]!.pricing?.price ?? Infinity;
      assert.ok(prev <= curr);
    }
  });
});
