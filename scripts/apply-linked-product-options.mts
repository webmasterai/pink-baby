/**
 * Backfill verified display SKUs into cms_products.sku, and attach
 * cross-product linkedOptionGroups for clearly verified families.
 *
 * Does NOT invent stock quantities or create duplicate sellable SKUs.
 * Selecting an option navigates to the existing product URL.
 */
import { getDb, resetDbConnection } from "../lib/db.ts";
import { ensureCmsReady } from "../lib/cms/runtime.ts";
import {
  getCmsProductBySlug,
  updateCmsProduct,
} from "../lib/cms/products.ts";
import { displaySku } from "../lib/product-content.ts";
import type { LinkedOptionGroup } from "../lib/commerce/linked-options.ts";

resetDbConnection();
ensureCmsReady();
const db = getDb();

type FamilyMember = {
  slug: string;
  label: string;
  expectedCapacityMl?: number;
  expectedFlow?: string;
};

type Family = {
  name: string;
  axis: "capacity" | "flow";
  axisLabel: string;
  members: FamilyMember[];
};

function capacityFromDescription(description: string): number | null {
  const m = description.match(/(?:bottle\s*)?capacity\s*:?\s*(\d{2,4})\s*ml/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function flowFromText(text: string): string | null {
  const m = text.match(
    /\b(slow\s*flow|medium\s*flow|fast\s*flow|variable\s*flow)\b/i,
  );
  return m ? m[1].replace(/\s+/g, " ") : null;
}

const capacityFamilies: Family[] = [
  {
    name: "PP Standard Neck Bottle SN-101/102/103",
    axis: "capacity",
    axisLabel: "Capacity",
    members: [
      { slug: "pp-standard-neck-bottle-sn-101", label: "60 ml", expectedCapacityMl: 60 },
      { slug: "pp-standard-neck-bottle-sn-102", label: "150 ml", expectedCapacityMl: 150 },
      { slug: "pp-standard-neck-bottle-sn-103", label: "240 ml", expectedCapacityMl: 240 },
    ],
  },
  {
    name: "PP Wide Neck Bottle WN-103/104/105",
    axis: "capacity",
    axisLabel: "Capacity",
    members: [
      { slug: "pp-wide-neck-baby-bottle-wn-103-2", label: "180 ml", expectedCapacityMl: 180 },
      { slug: "pp-wide-neck-baby-bottle-wn-104-2", label: "240 ml", expectedCapacityMl: 240 },
      { slug: "pp-wide-neck-baby-bottle-wn-105-2", label: "300 ml", expectedCapacityMl: 300 },
    ],
  },
  {
    name: "PPSU Wide Neck Bottle WN-106/107/108",
    axis: "capacity",
    axisLabel: "Capacity",
    members: [
      { slug: "ppsu-wide-neck-baby-bottle-wn-106", label: "180 ml", expectedCapacityMl: 180 },
      { slug: "ppsu-wide-neck-baby-bottle-wn-107", label: "240 ml", expectedCapacityMl: 240 },
      { slug: "ppsu-wide-neck-baby-bottle-wn-108", label: "300 ml", expectedCapacityMl: 300 },
    ],
  },
  {
    name: "Glass Standard Neck Bottle SNG-121/122/123",
    axis: "capacity",
    axisLabel: "Capacity",
    members: [
      {
        slug: "ultra-wide-neck-glass-feeding-bottle-wn-121-copy",
        label: "60 ml",
        expectedCapacityMl: 60,
      },
      {
        slug: "standered-neck-glass-feeding-bottle-sng-122",
        label: "120 ml",
        expectedCapacityMl: 120,
      },
      {
        slug: "standered-neck-glass-feeding-bottle-sng-123",
        label: "240 ml",
        expectedCapacityMl: 240,
      },
    ],
  },
];

const flowFamilies: Family[] = [
  {
    name: "Wide-neck nipple PK2 (A-01…A-04)",
    axis: "flow",
    axisLabel: "Flow",
    members: [
      {
        slug: "wide-neck-slow-flow-nipple-pk2-s-a-01",
        label: "Slow Flow",
        expectedFlow: "slow flow",
      },
      {
        slug: "wide-neck-medium-flow-nipple-pk2-m-a-02",
        label: "Medium Flow",
        expectedFlow: "medium flow",
      },
      {
        slug: "wide-neck-fast-flow-nipple-pk2-l-a-03",
        label: "Fast Flow",
        expectedFlow: "fast flow",
      },
      {
        slug: "wide-neck-variable-flow-nipple-pk2-a-04",
        label: "Variable Flow",
        expectedFlow: "variable flow",
      },
    ],
  },
  {
    name: "Wide-neck nipple PK1 (A-11…A-14)",
    axis: "flow",
    axisLabel: "Flow",
    members: [
      {
        slug: "wide-neck-slow-flow-nipple-pk1-s-a-11",
        label: "Slow Flow",
        expectedFlow: "slow flow",
      },
      {
        slug: "wide-neck-medium-flow-nipple-pk1-m-a-12",
        label: "Medium Flow",
        expectedFlow: "medium flow",
      },
      {
        slug: "wide-neck-fast-flow-nipple-pk1-l-a-13",
        label: "Fast Flow",
        expectedFlow: "fast flow",
      },
      {
        slug: "wide-neck-variable-flow-nipple-pk1-a-14",
        label: "Variable Flow",
        expectedFlow: "variable flow",
      },
    ],
  },
  {
    name: "Ultra-wide-neck nipple PK2 (A-31…A-34)",
    axis: "flow",
    axisLabel: "Flow",
    members: [
      {
        slug: "ultra-wide-neck-slow-flow-nipple-pk2-s-a-31",
        label: "Slow Flow",
        expectedFlow: "slow flow",
      },
      {
        slug: "ultra-wide-neck-medium-flow-nipple-pk2-m-a-32",
        label: "Medium Flow",
        expectedFlow: "medium flow",
      },
      {
        slug: "ultra-wide-neck-fast-flow-nipple-pk2-l-a-33",
        label: "Fast Flow",
        expectedFlow: "fast flow",
      },
      {
        slug: "ultra-wide-neck-variable-flow-nipple-pk2-a-34",
        label: "Variable Flow",
        expectedFlow: "variable flow",
      },
    ],
  },
  {
    name: "Standard-neck nipple PK1 (A-21…A-24)",
    axis: "flow",
    axisLabel: "Flow",
    members: [
      {
        slug: "standard-neck-slow-flow-nipple-pk1-s-a-21",
        label: "Slow Flow",
        expectedFlow: "slow flow",
      },
      {
        slug: "standard-neck-medium-flow-nipple-pk1-m-a-22",
        label: "Medium Flow",
        expectedFlow: "medium flow",
      },
      {
        slug: "standard-neck-fast-flow-nipple-pk1-l-a-23",
        label: "Fast Flow",
        expectedFlow: "fast flow",
      },
      {
        slug: "standard-neck-variable-flow-nipple-pk1-a-24",
        label: "Variable Flow",
        expectedFlow: "variable flow",
      },
    ],
  },
];

const skipped: Array<{ family: string; reason: string }> = [];
const applied: Array<{ family: string; slugs: string[] }> = [];

function verifyAndBuildGroup(family: Family): LinkedOptionGroup | null {
  const options: LinkedOptionGroup["options"] = [];
  for (const member of family.members) {
    const product = getCmsProductBySlug(member.slug, { includeDraft: true });
    if (!product) {
      skipped.push({
        family: family.name,
        reason: `Missing product slug ${member.slug}`,
      });
      return null;
    }
    const text = `${product.name}\n${product.shortDescription}\n${product.description}`;
    if (member.expectedCapacityMl != null) {
      const found = capacityFromDescription(product.description || text);
      if (found !== member.expectedCapacityMl) {
        skipped.push({
          family: family.name,
          reason: `${member.slug} capacity expected ${member.expectedCapacityMl}ml, found ${found ?? "none"}`,
        });
        return null;
      }
    }
    if (member.expectedFlow) {
      const found = flowFromText(text)?.toLowerCase();
      if (found !== member.expectedFlow.toLowerCase()) {
        skipped.push({
          family: family.name,
          reason: `${member.slug} flow expected ${member.expectedFlow}, found ${found ?? "none"}`,
        });
        return null;
      }
    }
    options.push({ label: member.label, slug: product.slug });
  }
  return {
    axis: family.axis,
    label: family.axisLabel,
    options,
  };
}

function applyFamily(family: Family) {
  const group = verifyAndBuildGroup(family);
  if (!group) return;

  for (const member of family.members) {
    const product = getCmsProductBySlug(member.slug, { includeDraft: true })!;
    const verifiedSku = displaySku(product.sku, product.name);
    // Keep other axes if already present; replace same-axis group.
    const otherGroups = (product.linkedOptionGroups || []).filter(
      (g) => g.axis !== family.axis,
    );
    updateCmsProduct(
      product.id,
      {
        sku: verifiedSku || product.sku,
        linkedOptionGroups: [...otherGroups, group],
      },
      "linked-options-script",
      { expectedStockVersion: product.stockVersion },
    );
  }
  applied.push({ family: family.name, slugs: family.members.map((m) => m.slug) });
}

// 1) Backfill SKUs from name parentheses for entire catalog (no invention).
let skuBackfilled = 0;
let skuAlreadySet = 0;
let skuUnresolved = 0;
const all = db
  .prepare(`SELECT id, name, sku, slug FROM cms_products WHERE status != 'archived'`)
  .all() as Array<{ id: string; name: string; sku: string | null; slug: string }>;

for (const row of all) {
  const extracted = displaySku(row.sku, row.name);
  if (row.sku && row.sku.trim()) {
    skuAlreadySet += 1;
    continue;
  }
  if (!extracted) {
    skuUnresolved += 1;
    continue;
  }
  // Unique check
  const clash = db
    .prepare(`SELECT id FROM cms_products WHERE sku = ? AND id != ?`)
    .get(extracted, row.id) as { id: string } | undefined;
  if (clash) {
    skipped.push({
      family: "sku-backfill",
      reason: `SKU ${extracted} for ${row.slug} clashes with another product`,
    });
    continue;
  }
  const product = getCmsProductBySlug(row.slug, { includeDraft: true });
  if (!product) continue;
  updateCmsProduct(
    product.id,
    { sku: extracted },
    "sku-backfill-script",
    { expectedStockVersion: product.stockVersion },
  );
  skuBackfilled += 1;
}

// 2) Apply verified families
for (const family of [...capacityFamilies, ...flowFamilies]) {
  applyFamily(family);
}

// Ambiguous leftover notes for the report
const ambiguous = [
  {
    family: "Bottle colourways SN-101/01–/04 (and SN-102/103 / WN-110+ colour suffixes)",
    missing:
      "Colour axis kept separate from capacity. Ready later once colour names are confirmed per SKU and stock qty entered; do not fold into capacity selector.",
  },
  {
    family: "Sale teat shorts a-01…a-04 vs long PK2 listings",
    missing:
      "Likely duplicate listings of same A-0x codes at different prices/URLs — need keep-separate vs redirect decision before linking.",
  },
  {
    family: "Standard-neck -01 pack/price variants (A-21-01 etc.)",
    missing:
      "Different prices (Rs 250 vs Rs 470) — confirm pack size vs duplicate before linking into flow family.",
  },
  {
    family: "Ultra-wide WN-110…119 capacity ladder",
    missing:
      "Mixed colour suffixes and typo slugs (ulrta-*); verify each base capacity from description before linking.",
  },
  {
    family: "A-215 Orthodontic pacifier age stages",
    missing:
      "Differs by age label only — not clothing size; needs explicit age-stage axis decision.",
  },
  {
    family: "Numeric stock for all catalog products",
    missing:
      "stock_quantity remains null; availability still uses boolean/instock flags only — do not invent quantities.",
  },
];

console.log(
  JSON.stringify(
    {
      skuBackfilled,
      skuAlreadySet,
      skuUnresolved,
      applied,
      skipped,
      ambiguous,
    },
    null,
    2,
  ),
);
