import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import {
  applyDiscountAssignmentBatch,
  describeProductDiscountStatus,
} from "../lib/cms/product-discount-status.ts";
import type { DiscountRule } from "../lib/cms/types.ts";
import { resolveEffectiveProductPricing } from "../lib/commerce/effective-pricing.ts";

function rule(
  partial: Partial<DiscountRule> & Pick<DiscountRule, "id">,
): DiscountRule {
  return {
    id: partial.id,
    internalName: partial.internalName || partial.id,
    badgeLabel: partial.badgeLabel || "",
    dealLabel: partial.dealLabel || "",
    type: partial.type || "percent",
    value: partial.value ?? 25,
    enabled: partial.enabled ?? true,
    startsOn: partial.startsOn ?? null,
    endsOn: partial.endsOn ?? null,
    assignments: partial.assignments || [],
  };
}

const baseProduct = {
  id: "p-a",
  available: true,
  stockStatus: "instock",
  pricing: {
    currency: "PKR" as const,
    price: 1000,
    regularPrice: 1000,
    salePrice: null,
    onSale: false,
  },
  sizeVariations: [] as [],
};

describe("applyDiscountAssignmentBatch", () => {
  it("zero targets changes nothing and explains why", () => {
    const rules = [rule({ id: "r1" })];
    const out = applyDiscountAssignmentBatch(rules, {
      mode: "assign",
      ruleId: "r1",
      targets: [],
    });
    assert.equal(out.changed, 0);
    assert.match(out.error || "", /zero selection/i);
  });

  it("assign one product then remove restores base pricing eligibility", () => {
    let rules = [rule({ id: "r1", value: 20, dealLabel: "Flash" })];
    const assigned = applyDiscountAssignmentBatch(rules, {
      mode: "assign",
      ruleId: "r1",
      targets: [{ productId: "p-a", variationId: null }],
    });
    assert.ok(assigned.changed >= 1);
    rules = assigned.rules;

    const status = describeProductDiscountStatus(baseProduct, rules, "2026-11-23");
    assert.equal(status.kind, "rule");
    assert.equal(status.ruleId, "r1");
    assert.equal(status.badgeLabel, "20% OFF");

    const priced = resolveEffectiveProductPricing(baseProduct, {
      rules,
      today: "2026-11-23",
      productId: "p-a",
    });
    assert.equal(priced.price, 800);
    assert.equal(priced.dealLabel, "Flash");

    const other = resolveEffectiveProductPricing(
      { ...baseProduct, id: "p-b" },
      { rules, today: "2026-11-23", productId: "p-b" },
    );
    assert.equal(other.price, 1000);
    assert.equal(other.discountRuleId, null);

    const removed = applyDiscountAssignmentBatch(rules, {
      mode: "remove",
      ruleId: null,
      targets: [{ productId: "p-a", variationId: null }],
    });
    rules = removed.rules;
    const after = resolveEffectiveProductPricing(baseProduct, {
      rules,
      today: "2026-11-23",
      productId: "p-a",
    });
    assert.equal(after.price, 1000);
    assert.equal(after.badgeLabel, null);
    assert.equal(after.dealLabel, null);
    assert.equal(
      describeProductDiscountStatus(baseProduct, rules, "2026-11-23").kind,
      "none",
    );
  });

  it("manual sale stays distinct from rule overlay", () => {
    const rules = [
      rule({
        id: "r1",
        value: 30,
        assignments: [{ productId: "p-a", variationId: null }],
      }),
    ];
    const manual = {
      ...baseProduct,
      pricing: {
        currency: "PKR" as const,
        price: 900,
        regularPrice: 1000,
        salePrice: 900,
        onSale: true,
      },
      saleStartsAt: "2026-11-01",
      saleEndsAt: null,
    };
    const status = describeProductDiscountStatus(manual, rules, "2026-11-23");
    assert.equal(status.kind, "manual_sale");
    assert.equal(status.effectivePrice, 900);
    assert.equal(status.assignedRuleId, "r1");
  });
});

function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-discount-assign");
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
      `isolated assign case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("discount rule assignment publish (isolated)", () => {
  it("assign selected → cart matches; remove → base returns", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { ensureCmsReady } from "../../lib/cms/runtime.ts";
import {
  getDocument,
  saveDraft,
  publishDocument,
} from "../../lib/cms/documents.ts";
import { getDiscountRulesPayload } from "../../lib/cms/discount-rules.ts";
import { applyDiscountAssignmentBatch } from "../../lib/cms/product-discount-status.ts";
import { createCmsProduct } from "../../lib/cms/products.ts";
import { resolveEffectiveProductPricing } from "../../lib/commerce/effective-pricing.ts";
import { validateCartLines } from "../../lib/commerce/pricing.ts";

resetDbConnection();
getDb();
ensureCmsReady();

const selected = createCmsProduct(
  {
    name: "Assign Selected",
    slug: "assign-selected",
    sku: "AS-1",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1000, regularPrice: 1000, salePrice: null, onSale: false },
  },
  "test-actor",
);
const unselected = createCmsProduct(
  {
    name: "Assign Unselected",
    slug: "assign-unselected",
    sku: "AS-2",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1000, regularPrice: 1000, salePrice: null, onSale: false },
  },
  "test-actor",
);

const doc = getDocument("discount_rules");
assert.ok(doc);
let token = doc.conflictToken;

const saved = saveDraft({
  docKey: "discount_rules",
  payload: {
    rules: [
      {
        id: "rule_assign_iso",
        internalName: "Assign ISO 15%",
        badgeLabel: "",
        dealLabel: "ISO Deal",
        type: "percent",
        value: 15,
        enabled: true,
        startsOn: null,
        endsOn: null,
        assignments: [],
      },
    ],
  },
  conflictToken: token,
  actorId: "test-actor",
});
token = saved.conflictToken;
token = publishDocument({
  docKey: "discount_rules",
  conflictToken: token,
  actorId: "test-actor",
}).conflictToken;

let rules = getDiscountRulesPayload().rules;
const batch = applyDiscountAssignmentBatch(rules, {
  mode: "assign",
  ruleId: "rule_assign_iso",
  targets: [{ productId: selected.id, variationId: null }],
});
assert.ok(batch.changed >= 1);

const afterAssign = saveDraft({
  docKey: "discount_rules",
  payload: { rules: batch.rules },
  conflictToken: token,
  actorId: "test-actor",
});
token = afterAssign.conflictToken;
publishDocument({
  docKey: "discount_rules",
  conflictToken: token,
  actorId: "test-actor",
});

rules = getDiscountRulesPayload().rules;
const selPrice = resolveEffectiveProductPricing(selected, {
  rules,
  productId: selected.id,
});
const otherPrice = resolveEffectiveProductPricing(unselected, {
  rules,
  productId: unselected.id,
});
assert.equal(selPrice.price, 850);
assert.equal(selPrice.badgeLabel, "15% OFF");
assert.equal(selPrice.dealLabel, "ISO Deal");
assert.equal(otherPrice.price, 1000);
assert.equal(otherPrice.discountRuleId, null);

const cart = validateCartLines([
  { productId: selected.id, quantity: 1, buyerBabyAge: { kind: "months", months: 6 } },
  { productId: unselected.id, quantity: 1, buyerBabyAge: { kind: "months", months: 6 } },
]);
assert.equal(cart.ok, true);
assert.equal(cart.lines.find((l) => l.productId === selected.id)?.unitPricePkr, 850);
assert.equal(cart.lines.find((l) => l.productId === unselected.id)?.unitPricePkr, 1000);

const removed = applyDiscountAssignmentBatch(rules, {
  mode: "remove",
  ruleId: null,
  targets: [{ productId: selected.id, variationId: null }],
});
token = getDocument("discount_rules")!.conflictToken;
const cleared = saveDraft({
  docKey: "discount_rules",
  payload: { rules: removed.rules },
  conflictToken: token,
  actorId: "test-actor",
});
publishDocument({
  docKey: "discount_rules",
  conflictToken: cleared.conflictToken,
  actorId: "test-actor",
});

rules = getDiscountRulesPayload().rules;
assert.equal(
  resolveEffectiveProductPricing(selected, { rules, productId: selected.id }).price,
  1000,
);
const cart2 = validateCartLines([
  { productId: selected.id, quantity: 1, buyerBabyAge: { kind: "months", months: 6 } },
]);
assert.equal(cart2.lines[0]?.unitPricePkr, 1000);
assert.equal(cart2.lines[0]?.discountRuleId ?? null, null);

console.log("assign-remove-ok");
`);
  });
});
