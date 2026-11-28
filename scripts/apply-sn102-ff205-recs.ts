/**
 * Apply authorized, evidence-backed mappings for cart source SN-102 and FF-205.
 * Does not change prices/stock/categories/URLs/descriptions.
 */
import { ensureCmsReady } from "../lib/cms/runtime";
import { getCmsProductById, updateCmsProduct } from "../lib/cms/products";

ensureCmsReady();

type Row = {
  id: string;
  upsellProductIds?: string[];
  crossSellProductIds?: string[];
  why: string;
  upsellBlocked?: string;
};

const ROWS: Row[] = [
  {
    id: "wc-1845", // PP Standard Neck Bottle SN-102 (150 ml)
    // No upsell: glass ladder is 60/120/240 — no 150 ml glass counterpart.
    upsellProductIds: [],
    crossSellProductIds: ["wc-1640", "wc-1641"],
    why: "Cross-sell only: bottle → formula/snack storage accessories (powder box & container). Same complementary feeding evidence as other standard-neck bottles.",
    upsellBlocked:
      "No published glass standard-neck SKU at 150 ml (SN-102 capacity). Nearest glass sizes are 120 ml (SNG-122) and 240 ml (SNG-123) — not mapped (would invent capacity equivalence).",
  },
  {
    id: "wc-1654", // BABY FRIUT FEEDER FF-205
    upsellProductIds: [],
    crossSellProductIds: ["wc-1640"],
    why: "Cross-sell: powder box copy documents snack-cup dual use (“Remove the inner part to turn the cup into a snack cup”), complementary to fruit/veg feeder solids feeding.",
    upsellBlocked:
      "FF-206/FF-207 are size letters at the same price with identical descriptions; size/colour are not automatic upgrades. No material-alternative SKU documented.",
  },
];

const report = [];
for (const row of ROWS) {
  const existing = getCmsProductById(row.id);
  if (!existing) throw new Error(`Missing ${row.id}`);
  for (const tid of [
    ...(row.upsellProductIds || []),
    ...(row.crossSellProductIds || []),
  ]) {
    const t = getCmsProductById(tid);
    if (!t || t.status !== "published" || !t.available) {
      throw new Error(`Bad target ${tid}`);
    }
  }
  updateCmsProduct(
    row.id,
    {
      upsellProductIds: row.upsellProductIds || [],
      crossSellProductIds: row.crossSellProductIds || [],
    },
    "apply-sn102-ff205-recs",
  );
  const saved = getCmsProductById(row.id)!;
  report.push({
    id: saved.id,
    name: saved.name,
    sku: saved.sku,
    upsellProductIds: saved.upsellProductIds,
    crossSellProductIds: saved.crossSellProductIds,
    why: row.why,
    upsellBlocked: row.upsellBlocked || null,
  });
}

console.log(JSON.stringify({ ok: true, report }, null, 2));
