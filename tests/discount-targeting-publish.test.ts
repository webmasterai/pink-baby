import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

/**
 * Draft vs publish targeting: clearing targets in draft must not change
 * storefront until Publish; after Publish, pricing eligibility is corrected.
 */
function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-discount-targeting");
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
      `isolated targeting case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("discount targeting publish (isolated)", () => {
  it("draft clear keeps storefront until publish; then price and badges revert", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { ensureCmsReady } from "../../lib/cms/runtime.ts";
import {
  getDocument,
  getPublishedPayload,
  getEditablePayload,
  saveDraft,
  publishDocument,
} from "../../lib/cms/documents.ts";
import { getDiscountRulesPayload } from "../../lib/cms/discount-rules.ts";
import { resolveEffectiveProductPricing } from "../../lib/commerce/effective-pricing.ts";
import { summarizeCampaignOffer } from "../../lib/cms/promo-offer-summary.ts";
import {
  createCmsProduct,
} from "../../lib/cms/products.ts";

resetDbConnection();
getDb();
ensureCmsReady();

const product = createCmsProduct(
  {
    name: "Target Fixture",
    slug: "target-fixture",
    sku: "TGT-1",
    status: "published",
    available: true,
    pricing: {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
  },
  "test-actor",
);

const other = createCmsProduct(
  {
    name: "Other Fixture",
    slug: "other-fixture",
    sku: "TGT-2",
    status: "published",
    available: true,
    pricing: {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
  },
  "test-actor",
);

const doc = getDocument("discount_rules");
assert.ok(doc);

const withTarget = {
  rules: [
    {
      id: "rule_iso_target",
      internalName: "Isolated 25%",
      badgeLabel: "wrong",
      dealLabel: "Flash Deal",
      type: "percent",
      value: 25,
      enabled: true,
      startsOn: null,
      endsOn: null,
      assignments: [{ productId: product.id, variationId: null }],
    },
  ],
};

let token = doc.conflictToken;
const saved = saveDraft({
  docKey: "discount_rules",
  payload: withTarget,
  conflictToken: token,
  actorId: "test-actor",
});
token = saved.conflictToken;
const published = publishDocument({
  docKey: "discount_rules",
  conflictToken: token,
  actorId: "test-actor",
});
token = published.conflictToken;

const pubRules = getDiscountRulesPayload().rules;
assert.equal(pubRules.length, 1);
assert.equal(pubRules[0]!.enabled, true);
assert.equal(pubRules[0]!.assignments.length, 1);

const priced = resolveEffectiveProductPricing(product, {
  rules: pubRules,
  productId: product.id,
});
assert.equal(priced.price, 750);
assert.equal(priced.onSale, true);
assert.equal(priced.badgeLabel, "25% OFF");
assert.equal(priced.dealLabel, "Flash Deal");

const otherPriced = resolveEffectiveProductPricing(other, {
  rules: pubRules,
  productId: other.id,
});
assert.equal(otherPriced.price, 1000);
assert.equal(otherPriced.onSale, false);

const offer = summarizeCampaignOffer(
  { discountRuleIds: ["rule_iso_target"] },
  pubRules,
);
assert.equal(offer.kind, "percent_exact");
assert.equal(offer.percent, 25);

// Draft: clear targets (storefront must stay discounted until Publish)
const clearedDraft = saveDraft({
  docKey: "discount_rules",
  payload: {
    rules: [
      {
        ...withTarget.rules[0],
        enabled: true,
        assignments: [],
      },
    ],
  },
  conflictToken: token,
  actorId: "test-actor",
});
token = clearedDraft.conflictToken;

const stillPublished = getDiscountRulesPayload().rules;
assert.equal(stillPublished[0]!.assignments.length, 1);
assert.equal(
  resolveEffectiveProductPricing(product, {
    rules: stillPublished,
    productId: product.id,
  }).price,
  750,
);

const editable = getEditablePayload("discount_rules") as { rules: unknown[] };
assert.ok(editable);
// Canonicalize on save: empty targets force enabled false in draft JSON.
const draftRules = (editable as { rules: { enabled: boolean; assignments: unknown[] }[] }).rules;
assert.equal(draftRules[0]!.assignments.length, 0);
assert.equal(draftRules[0]!.enabled, false);

const afterPublish = publishDocument({
  docKey: "discount_rules",
  conflictToken: token,
  actorId: "test-actor",
});
assert.ok(afterPublish.publishedAt);

const finalRules = getDiscountRulesPayload().rules;
assert.equal(finalRules[0]!.assignments.length, 0);
assert.equal(finalRules[0]!.enabled, false);

const reverted = resolveEffectiveProductPricing(product, {
  rules: finalRules,
  productId: product.id,
});
assert.equal(reverted.price, 1000);
assert.equal(reverted.onSale, false);
assert.equal(reverted.badgeLabel, null);
assert.equal(reverted.dealLabel, null);
assert.equal(reverted.discountRuleId, null);

const noOffer = summarizeCampaignOffer(
  { discountRuleIds: ["rule_iso_target"] },
  finalRules,
);
assert.equal(noOffer.kind, "none");
assert.equal(noOffer.percent, null);

const rawPublished = getPublishedPayload("discount_rules") as {
  rules: { enabled: boolean; assignments: unknown[] }[];
};
assert.equal(rawPublished.rules[0]!.enabled, false);
assert.equal(rawPublished.rules[0]!.assignments.length, 0);

console.log("targeting-publish-ok");
`);
  });
});
