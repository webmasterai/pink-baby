/**
 * Apply verified CMS upsell/cross-sell mappings (authorized catalog relationship write).
 * Does not change prices, stock, categories, URLs, or descriptions.
 */
import { ensureCmsReady } from "../lib/cms/runtime";
import {
  getCmsProductById,
  updateCmsProduct,
} from "../lib/cms/products";

ensureCmsReady();

type Mapping = {
  sourceId: string;
  upsellProductIds?: string[];
  crossSellProductIds?: string[];
  why: string;
};

/**
 * Evidence-backed mappings only. Uncertain pairs left unset (see audit doc).
 */
const MAPPINGS: Mapping[] = [
  {
    sourceId: "wc-1846", // PP Standard Neck Bottle SN-101 (60 ml)
    upsellProductIds: ["wc-3178"], // Standard Neck Glass SNG-121 (60 ml)
    crossSellProductIds: ["wc-1640", "wc-1641"], // milk powder box + container
    why: "Upsell: same standard-neck family + 60 ml capacity ladder, PP→glass material alternative. Cross: formula storage accessories for bottle feeding (powder box copy references 60ml portions).",
  },
  {
    sourceId: "wc-1844", // PP Standard Neck Bottle SN-103 (240 ml)
    upsellProductIds: ["wc-3186"], // Standard Neck Glass SNG-123 (240 ml)
    crossSellProductIds: ["wc-1640"],
    why: "Upsell: both list 240 ml in capacity-linked groups; standard-neck glass material alternative. Cross: formula storage complement.",
  },
  {
    sourceId: "wc-3178", // Glass SNG-121
    crossSellProductIds: ["wc-1640", "wc-1641"],
    why: "Cross only: glass bottle → formula storage accessories. No reverse PP upsell (not treating PP as premium).",
  },
  {
    sourceId: "wc-3186", // Glass SNG-123
    crossSellProductIds: ["wc-1641"],
    why: "Cross: 240 ml glass bottle → milk powder container accessory.",
  },
  {
    sourceId: "wc-1668", // Breast pump with bottle
    crossSellProductIds: ["wc-1669", "wc-1370"], // breast shield + disposable pads
    why: "Cross: breast-care line complements named for pumping / nursing use (shield + pads with pump).",
  },
];

const report: Array<Record<string, unknown>> = [];

for (const m of MAPPINGS) {
  const existing = getCmsProductById(m.sourceId);
  if (!existing) {
    report.push({ sourceId: m.sourceId, ok: false, error: "missing product" });
    continue;
  }
  for (const id of [
    ...(m.upsellProductIds || []),
    ...(m.crossSellProductIds || []),
  ]) {
    const t = getCmsProductById(id);
    if (!t || t.status !== "published" || !t.available) {
      throw new Error(
        `Target ${id} for ${m.sourceId} is missing, unpublished, or unavailable`,
      );
    }
  }

  updateCmsProduct(
    m.sourceId,
    {
      ...(m.upsellProductIds
        ? { upsellProductIds: m.upsellProductIds }
        : {}),
      ...(m.crossSellProductIds
        ? { crossSellProductIds: m.crossSellProductIds }
        : {}),
    },
    "apply-cart-rec-mappings",
  );

  const saved = getCmsProductById(m.sourceId)!;
  report.push({
    sourceId: m.sourceId,
    sourceName: saved.name,
    upsellProductIds: saved.upsellProductIds,
    crossSellProductIds: saved.crossSellProductIds,
    why: m.why,
    ok: true,
  });
}

console.log(JSON.stringify({ applied: report.length, report }, null, 2));
