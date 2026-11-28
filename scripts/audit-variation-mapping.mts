/**
 * Read-only catalog audit → variation mapping preview.
 * Does not modify CMS products, URLs, or stock.
 */
import fs from "node:fs";
import path from "node:path";
import { getDb, resetDbConnection } from "../lib/db.ts";
import { ensureCmsReady } from "../lib/cms/runtime.ts";

resetDbConnection();
ensureCmsReady();
const db = getDb();

type Payload = {
  shortDescription?: string;
  description?: string;
  attributes?: Array<{ name?: string; terms?: string[]; options?: string[] }>;
  pricing?: { price?: number | null; regularPrice?: number | null };
  stockStatus?: string;
  stockQuantity?: number | null;
  sizeVariations?: unknown[];
};

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  category: string | null;
  price: number | null;
  stockStatus: string;
  stockQty: number | "MISSING";
  description: string;
  modelCodes: string[];
  flow: string | null;
  capacityMl: number | null;
  colour: string | null;
  teatCode: string | null; // (S)/(M)/(L)/(+) on nipples — not clothing size
  neck: string | null;
  pack: string | null;
  ageLabel: string | null;
  material: string | null;
};

type PreviewRow = {
  productFamily: string;
  existingProductSku: string;
  axisValue: string;
  currentPrice: string;
  knownStock: string;
  source: string;
  missing: string;
  confidence: string;
  note: string;
  slug: string;
};

function uniq<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

function decodeHtml(s: string): string {
  return s
    .replace(/&#8217;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ");
}

function extractFlow(text: string): string | null {
  const m = text.match(
    /\b(slow\s*flow|medium\s*flow|fast\s*flow|variable\s*flow)\b/i,
  );
  if (!m) return null;
  return m[1].replace(/\s+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractCapacityMl(text: string): number | null {
  const patterns = [
    /(?:bottle\s*)?capacity\s*:?\s*(\d{2,4})\s*ml/i,
    /bottles?\s*capacity\s*:?\s*(\d{2,4})\s*ml/i,
    /(\d{2,4})\s*ml\s+(?:wide\s*neck\s+)?feeding\s+bottle/i,
    /\b(\d{2,4})\s*ml\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (n >= 30 && n <= 500) return n;
    }
  }
  return null;
}

function extractColour(text: string): string | null {
  // Ignore brand "Pink Baby" so it is not treated as a product colour.
  const cleaned = text.replace(/\bpink\s*baby\b/gi, " ");
  const m = cleaned.match(
    /\b(pink|blue|green|yellow|white|black|purple|lilac|lavender|peach|beige|grey|gray|red|orange|brown|assorted|multi[- ]?colou?r)\b/i,
  );
  return m ? m[1] : null;
}

function extractTeatCode(name: string): string | null {
  // Nipple pack codes in titles: (S) (M) (L) (+) — orifice/teat grade, NOT clothing
  const m = name.match(/\(([SML+]|XL)\)/i);
  return m ? m[1].toUpperCase() : null;
}

function extractNeck(text: string): string | null {
  if (/ultra\s*wide/i.test(text)) return "ultra-wide-neck";
  if (/wide\s*neck/i.test(text)) return "wide-neck";
  if (/standard\s*neck|standered\s*neck|standereds?\s*neck/i.test(text))
    return "standard-neck";
  return null;
}

function extractPack(text: string): string | null {
  const m = text.match(/\b(pk[- ]?\d+|pack\s*of\s*\d+)\b/i);
  return m ? m[1].toUpperCase().replace(/\s+/g, "") : null;
}

function extractAgeLabel(text: string): string | null {
  const m = text.match(
    /\b(\d{1,2}\s*[-–]\s*\d{1,2}\s*M(?:onths?)?|\d{1,2}\s*M(?:onths?)?\s*\+?|\d{1,2}\s*\+\s*(?:months?)?|newborn|0m\+|3m\+|6m\+|9\s*months?\s*\+)\b/i,
  );
  return m ? m[1].replace(/\s+/g, " ") : null;
}

function extractMaterial(text: string): string | null {
  if (/\bppsu\b/i.test(text)) return "PPSU";
  if (/\bglass\b/i.test(text)) return "Glass";
  if (/\bpp\b/i.test(text)) return "PP";
  return null;
}

function extractModelCodes(name: string, slug: string): string[] {
  const codes: string[] = [];
  for (const m of name.matchAll(
    /\(([A-Z]{1,4}-?\d{2,4}(?:\/\d{2})?(?:-\d{2})?)\)/gi,
  )) {
    codes.push(m[1].toUpperCase());
  }
  // Leading A-01 style in name
  const lead = name.match(/^([A-Z]-\d{2,3}(?:-\d{2})?)\b/i);
  if (lead) codes.push(lead[1].toUpperCase());
  // From slug tails: sn-101-01, a-21-01
  const slugCode = slug.match(
    /(?:^|-)((?:sn|wn|sng|uw|a)[-_]?\d{2,3}(?:[-_/]\d{2})?)/i,
  );
  if (slugCode) codes.push(slugCode[1].toUpperCase().replace(/_/g, "-"));
  return uniq(codes.map((c) => c.replace(/_/g, "-")));
}

function baseModel(code: string): string {
  // SN-101/01 → SN-101 ; A-21-01 → A-21 ; A-01 → A-01
  return code.replace(/\/\d+$/, "").replace(/-\d{2}$/, (m, offset, s) => {
    // Keep A-01 (primary model); strip only trailing -01 pack/colour suffix when base has enough digits
    const core = s.slice(0, offset);
    if (/^[A-Z]+-\d{2,3}$/i.test(core) && /-\d{2}$/.test(m)) {
      // A-21-01 → A-21; SN-101-01 handled via slash form mostly
      if (/^(SN|WN|SNG|UW)-/i.test(core)) return m; // don't strip WN-103 style
      return ""; // A-21-01 → A-21
    }
    return m;
  });
}

function colourSuffix(code: string): string | null {
  const slash = code.match(/\/(\d{2})$/);
  if (slash) return `/${slash[1]}`;
  const dash = code.match(/^([A-Z]+-\d{2,3})-(\d{2})$/i);
  if (dash) return `-${dash[2]}`;
  return null;
}

const rows = db
  .prepare(
    `SELECT id, name, slug, sku, primary_category_slug, payload_json, stock_quantity, available
     FROM cms_products WHERE status != 'archived' ORDER BY name`,
  )
  .all() as Array<{
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  primary_category_slug: string | null;
  payload_json: string;
  stock_quantity: number | null;
  available: number;
}>;

const products: Product[] = rows.map((row) => {
  let payload: Payload = {};
  try {
    payload = JSON.parse(row.payload_json) as Payload;
  } catch {
    payload = {};
  }
  const description = decodeHtml(
    [payload.shortDescription || "", payload.description || ""].join("\n"),
  );
  const blob = `${row.name}\n${description}`;
  const stockQty: number | "MISSING" =
    row.stock_quantity != null
      ? row.stock_quantity
      : payload.stockQuantity != null && Number.isFinite(Number(payload.stockQuantity))
        ? Number(payload.stockQuantity)
        : "MISSING";

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    category: row.primary_category_slug,
    price: payload.pricing?.price ?? payload.pricing?.regularPrice ?? null,
    stockStatus: payload.stockStatus || (row.available ? "instock" : "outofstock"),
    stockQty,
    description,
    modelCodes: extractModelCodes(row.name, row.slug),
    flow: extractFlow(blob),
    capacityMl: extractCapacityMl(blob),
    colour: extractColour(blob),
    teatCode: extractTeatCode(row.name),
    neck: extractNeck(blob),
    pack: extractPack(blob),
    ageLabel: extractAgeLabel(blob),
    material: extractMaterial(blob),
  };
});

function missingFor(p: Product, extras: string[] = []): string {
  const m = [...extras];
  if (!p.sku) m.push("SKU");
  if (p.stockQty === "MISSING") m.push("numeric stock qty");
  if (p.price == null) m.push("price");
  return m.length ? uniq(m).join("; ") : "—";
}

function stockCell(p: Product): string {
  if (p.stockQty === "MISSING") {
    return `MISSING qty (status: ${p.stockStatus})`;
  }
  return String(p.stockQty);
}

function priceCell(p: Product): string {
  return p.price != null ? `Rs ${p.price}` : "—";
}

function productCell(p: Product): string {
  const code = p.modelCodes[0] || "—";
  return `${p.name} | slug:${p.slug} | model:${code} | sku:${p.sku || "—"}`;
}

type FamilyDef = {
  productFamily: string;
  axis: "flow" | "capacity" | "colour" | "age-stage" | "mixed";
  confidence: "high" | "medium" | "low";
  note: string;
  members: Product[];
  valueFor: (p: Product) => string;
  sourceFor: (p: Product) => string;
  extraMissing?: (p: Product) => string[];
};

const families: FamilyDef[] = [];

function addFamily(f: FamilyDef) {
  if (f.members.length >= 2) families.push(f);
}

// --- Explicit sale teat series A-01..A-04 (may duplicate long PK2 listings) ---
const saleTeats = ["A-01", "A-02", "A-03", "A-04"]
  .map((code) =>
    products.find(
      (p) =>
        p.slug.toLowerCase() === code.toLowerCase() ||
        (p.name.toUpperCase().startsWith(code) && /teat/i.test(p.name)),
    ),
  )
  .filter((p): p is Product => !!p);
addFamily({
  productFamily: "Wide-neck teat sale series (A-01…A-04)",
  axis: "flow",
  confidence: "high",
  note:
    "Short sale titles for wide-neck teat flows. Likely duplicates of long PK2 nipple listings with the same A-0x codes — decide keep-separate vs redirect before any merge. Age in title is flow-stage marketing, not clothing size.",
  members: saleTeats,
  valueFor: (p) =>
    `flow: ${p.flow || "?"}${p.ageLabel ? ` · age-label ${p.ageLabel}` : ""}`,
  sourceFor: () => "product name flow keyword + A-0x series",
  extraMissing: (p) => {
    const e = ["confirm vs long PK2 duplicate listing"];
    if (!p.sku) e.push("SKU");
    return e;
  },
});

// --- Nipple / teat flow families by neck + pack (long listings) ---
const nippleLike = products.filter(
  (p) =>
    (/nipple/i.test(p.name) || (/teat/i.test(p.name) && p.pack)) &&
    !saleTeats.includes(p),
);

const nippleGroups = new Map<string, Product[]>();
for (const p of nippleLike) {
  // Fix truncated "TANDARD" / "tandard" slugs → standard-neck
  const neck =
    p.neck ||
    (/tandard|standard/i.test(p.name + p.slug) ? "standard-neck" : "unknown-neck");
  const pack = p.pack || "PK?";
  // Split pack-size price variants (-01) into same flow family but note dual pack SKUs
  const key = `${neck}|${pack}`;
  const list = nippleGroups.get(key) || [];
  list.push(p);
  nippleGroups.set(key, list);
}

for (const [key, members] of nippleGroups) {
  const flows = uniq(members.map((m) => m.flow).filter(Boolean) as string[]);
  if (flows.length < 2) continue;
  const [neck, pack] = key.split("|");
  addFamily({
    productFamily: `Nipple ${neck} ${pack}`,
    axis: "flow",
    confidence: "high",
    note:
      "Nipple-flow family. (S)/(M)/(L)/(+) are teat orifice codes tied to flow — not clothing size. Age labels in titles are flow-stage marketing, not garment size. Do not merge URLs until approved. -01 SKUs may be alternate pack/price — confirm before collapsing.",
    members,
    valueFor: (p) => {
      const parts = [
        p.flow || "flow?",
        p.teatCode ? `teat-code ${p.teatCode}` : null,
        p.ageLabel ? `age-label ${p.ageLabel}` : null,
        p.modelCodes[0] || null,
      ].filter(Boolean);
      return `flow: ${parts.join(" · ")}`;
    },
    sourceFor: (p) =>
      `name/description flow keyword${p.teatCode ? " + teat code in title" : ""}`,
    extraMissing: (p) => {
      const e: string[] = [];
      if (!p.flow) e.push("flow label");
      if (/-\d{2}$/.test(p.modelCodes[0] || "") || /-\d{2}$/.test(p.slug)) {
        e.push("confirm whether -01 is pack/price variant or duplicate");
      }
      return e;
    },
  });
}

// --- Bottle colour subfamilies: same base model SN-101 + /01-/04 ---
const bottleLike = products.filter(
  (p) => /bottle/i.test(p.name) && !/pump/i.test(p.name),
);

const bottleBaseGroups = new Map<string, Product[]>();
for (const p of bottleLike) {
  const codes = p.modelCodes.length
    ? p.modelCodes
    : [p.slug.toUpperCase()];
  const bases = uniq(
    codes.map((c) => {
      const norm = c.toUpperCase().replace(/_/g, "-");
      // SN-101/01 or SN-101-01 → SN-101
      const m = norm.match(/^((?:SN|WN|SNG|UW)-?\d{2,3})/i);
      if (m) return m[1].replace(/^(SN|WN|SNG|UW)(\d)/i, "$1-$2");
      return baseModel(norm);
    }),
  );
  for (const b of bases) {
    const list = bottleBaseGroups.get(b) || [];
    if (!list.includes(p)) list.push(p);
    bottleBaseGroups.set(b, list);
  }
}

for (const [base, members] of bottleBaseGroups) {
  if (members.length < 2) continue;
  const capacities = uniq(
    members.map((m) => m.capacityMl).filter((n): n is number => n != null),
  );
  const flows = uniq(members.map((m) => m.flow).filter(Boolean) as string[]);
  const suffixes = members.map((m) => {
    const code = m.modelCodes.find((c) => c.toUpperCase().startsWith(base)) || m.modelCodes[0] || "";
    return colourSuffix(code.toUpperCase());
  });
  const hasColourSuffixes = suffixes.some((s) => s != null);

  if (hasColourSuffixes && capacities.length <= 1) {
    addFamily({
      productFamily: `Bottle ${base} (${capacities[0] ? `${capacities[0]}ml` : "capacity?"})`,
      axis: "colour",
      confidence: "medium",
      note:
        "Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.",
      members,
      valueFor: (p) => {
        const code = p.modelCodes[0] || "—";
        const suf = colourSuffix(code.toUpperCase()) || "(base)";
        return `colour: ${p.colour || `UNKNOWN ${suf}`}${p.capacityMl ? ` · capacity ${p.capacityMl}ml` : ""}${p.flow ? ` · includes ${p.flow}` : ""}`;
      },
      sourceFor: (p) =>
        p.colour
          ? "shortDescription print/colour theme + model suffix"
          : "model suffix /01–/04 only; colour name missing in CMS text",
      extraMissing: (p) => {
        const e: string[] = [];
        if (!p.colour) e.push("colour name (not in CMS text)");
        if (!p.capacityMl) e.push("capacity confirm");
        return e;
      },
    });
  }
}

// --- Bottle capacity families across base models in same series ---
type SeriesSpec = {
  family: string;
  bases: string[];
  note: string;
};

const seriesList: SeriesSpec[] = [
  {
    family: "PP Standard Neck Bottle (SN-101/102/103)",
    bases: ["SN-101", "SN-102", "SN-103"],
    note: "Capacity line (60/150/240ml). Each capacity ships with a matching flow teat — capacity is the primary axis; flow is bundled, not a separate selectable size. Colour SKUs (/01–/04) listed under each capacity family separately.",
  },
  {
    family: "PP Wide Neck Bottle (WN-103/104/105)",
    bases: ["WN-103", "WN-104", "WN-105"],
    note: "Capacity line (180/240/300ml) with bundled flow teat per capacity. Material PP.",
  },
  {
    family: "PPSU Wide Neck Bottle (WN-106/107/108)",
    bases: ["WN-106", "WN-107", "WN-108"],
    note: "PPSU capacity line (180/240/300ml) with bundled flow teat per capacity. Separate from PP WN-103–105.",
  },
  {
    family: "Glass Standard Neck Bottle (SNG-121/122/123)",
    bases: ["SNG-121", "SNG-122", "SNG-123"],
    note: "Glass capacity line. Confirm each capacity from description; do not infer from age alone.",
  },
];

// Ultra-wide capacity line using base (non-colour) SKUs only
const ultraBases = ["WN-110", "WN-111", "WN-112", "WN-113", "WN-114", "WN-115", "WN-116", "WN-117", "WN-118", "WN-119"];
seriesList.push({
  family: "Ultra Wide Neck Feeding Bottle (WN-110…119)",
  bases: ultraBases,
  note:
    "Capacity ladder for ultra-wide bottles. Colour suffixes (/01…) belong in per-model colour families, not here. Prefer one base listing per capacity when applying variations.",
});

for (const series of seriesList) {
  // Prefer the base (non-suffix) listing for each capacity when available
  const members: Product[] = [];
  for (const b of series.bases) {
    const matches = products.filter((p) =>
      p.modelCodes.some((c) => {
        const u = c.toUpperCase();
        return u === b || u.startsWith(`${b}/`) || u === b.replace("-", "");
      }) || new RegExp(b.replace("-", "[-]?"), "i").test(p.name),
    );
    // Prefer exact base model without colour suffix for capacity preview
    const exact =
      matches.find((p) =>
        p.modelCodes.some((c) => c.toUpperCase() === b),
      ) ||
      matches.find((p) => !colourSuffix((p.modelCodes[0] || "").toUpperCase())) ||
      matches[0];
    if (exact && !members.includes(exact)) members.push(exact);
  }
  if (members.length < 2) continue;
  addFamily({
    productFamily: series.family,
    axis: "capacity",
    confidence: members.every((m) => m.capacityMl != null) ? "high" : "medium",
    note: series.note,
    members,
    valueFor: (p) =>
      `capacity: ${p.capacityMl != null ? `${p.capacityMl}ml` : "UNKNOWN"}${p.flow ? ` · bundled ${p.flow}` : ""}${p.ageLabel ? ` · age-label ${p.ageLabel}` : ""}`,
    sourceFor: (p) =>
      p.capacityMl != null
        ? "description Bottle Capacity"
        : "model series pattern; capacity missing in text",
    extraMissing: (p) => {
      const e: string[] = [];
      if (p.capacityMl == null) e.push("capacity ml");
      return e;
    },
  });
}

// --- Age-stage only pairs (NOT size) ---
const ageStageBuckets = new Map<string, Product[]>();
for (const p of products) {
  if (!p.ageLabel) continue;
  if (p.flow && /teat|nipple/i.test(p.name)) continue; // already in flow families
  const stem = p.name
    .replace(/\b\d{1,2}\s*[-–]\s*\d{1,2}\s*M(?:onths?)?\b/gi, "")
    .replace(/\b\d{1,2}\s*M(?:onths?)?\s*\+?\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  if (stem.length < 8) continue;
  const list = ageStageBuckets.get(stem) || [];
  list.push(p);
  ageStageBuckets.set(stem, list);
}

for (const [stem, members] of ageStageBuckets) {
  const ages = uniq(members.map((m) => m.ageLabel).filter(Boolean) as string[]);
  if (members.length < 2 || ages.length < 2) continue;
  // skip if already covered
  const already = families.some((f) =>
    f.members.some((m) => members.some((x) => x.slug === m.slug)),
  );
  if (already) continue;
  addFamily({
    productFamily: stem.slice(0, 60),
    axis: "age-stage",
    confidence: "low",
    note:
      "Listings differ by baby age label only. Per rules this is NOT clothing size and must not be auto-mapped to sizeVariations without an explicit age-stage axis decision.",
    members,
    valueFor: (p) => `age-stage: ${p.ageLabel || "—"} (not size)`,
    sourceFor: () => "age token in name only",
    extraMissing: () => [
      "confirm whether age-stage should become a variation axis or stay separate products",
    ],
  });
}

// Milk powder box colour?
const powder = products.filter((p) => /milk powder box/i.test(p.name));
if (powder.length >= 2) {
  addFamily({
    productFamily: "Pink Baby Milk Powder Box PP (A-201)",
    axis: "colour",
    confidence: "low",
    note: "Possible colour / pack variants of milk powder box. Colour not verified in description.",
    members: powder,
    valueFor: (p) => `colour: ${p.colour || `UNKNOWN (${p.modelCodes[0] || p.slug})`}`,
    sourceFor: () => "adjacent model codes A-201-01 / A-201-02",
    extraMissing: () => ["colour name", "confirm same product family"],
  });
}

const previewRows: PreviewRow[] = [];
for (const f of families) {
  for (const p of f.members) {
    previewRows.push({
      productFamily: f.productFamily,
      existingProductSku: productCell(p),
      axisValue: f.valueFor(p),
      currentPrice: priceCell(p),
      knownStock: stockCell(p),
      source: f.sourceFor(p),
      missing: missingFor(p, f.extraMissing?.(p) || []),
      confidence: f.confidence,
      note: f.note,
      slug: p.slug,
    });
  }
}

const covered = new Set(previewRows.map((r) => r.slug));
const uncovered = products.filter((p) => !covered.has(p.slug));

const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "docs", "audits");
fs.mkdirSync(outDir, { recursive: true });
const mdPath = path.join(outDir, `${stamp}-variation-mapping-preview.md`);
const jsonPath = path.join(outDir, `${stamp}-variation-mapping-preview.json`);

const summary = {
  generatedAt: new Date().toISOString(),
  catalogProductsAudited: products.length,
  productsWithExistingSizeVariations: products.filter((p) => {
    try {
      const payload = JSON.parse(
        rows.find((r) => r.id === p.id)!.payload_json,
      ) as Payload;
      return (payload.sizeVariations || []).length > 0;
    } catch {
      return false;
    }
  }).length,
  candidateFamilies: families.length,
  previewRows: previewRows.length,
  uncoveredProducts: uncovered.length,
  stockMissingCount: products.filter((p) => p.stockQty === "MISSING").length,
  skuMissingCount: products.filter((p) => !p.sku).length,
  rules: [
    "Age ranges are NOT treated as clothing size",
    "Flow, capacity, colour, and teat-codes are separate axes",
    "Teat (S)/(M)/(L)/(+) codes are orifice grades tied to flow — not garment size",
    "Numeric stock is never invented from instock/outofstock",
    "No merges, URL changes, or CMS writes in this step",
  ],
};

const md: string[] = [];
md.push(`# Variation mapping preview (${stamp})`);
md.push("");
md.push("**Status: preview only — no catalog records modified.**");
md.push("");
md.push("## Rules applied");
for (const r of summary.rules) md.push(`- ${r}`);
md.push("");
md.push("## Summary");
md.push(`| Metric | Value |`);
md.push(`|---|---|`);
md.push(`| Products audited | ${summary.catalogProductsAudited} |`);
md.push(`| Already have sizeVariations | ${summary.productsWithExistingSizeVariations} |`);
md.push(`| Candidate families | ${summary.candidateFamilies} |`);
md.push(`| Mapping preview rows | ${summary.previewRows} |`);
md.push(`| Not in a candidate family | ${summary.uncoveredProducts} |`);
md.push(`| Missing numeric stock qty | ${summary.stockMissingCount} |`);
md.push(`| Missing SKU | ${summary.skuMissingCount} |`);
md.push("");
md.push("## Mapping preview");
md.push("");

const byFamily = new Map<string, PreviewRow[]>();
for (const row of previewRows) {
  const list = byFamily.get(row.productFamily) || [];
  list.push(row);
  byFamily.set(row.productFamily, list);
}

for (const f of families) {
  const rowsFor = byFamily.get(f.productFamily) || [];
  md.push(`### ${f.productFamily}`);
  md.push("");
  md.push(`- **Axis:** ${f.axis}`);
  md.push(`- **Confidence:** ${f.confidence}`);
  md.push(`- **Note:** ${f.note}`);
  md.push("");
  md.push(
    "| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |",
  );
  md.push("|---|---|---|---|---|---|---|");
  for (const r of rowsFor) {
    md.push(
      `| ${r.productFamily} | ${r.existingProductSku.replace(/\|/g, "\\|")} | ${r.axisValue} | ${r.currentPrice} | ${r.knownStock} | ${r.source} | ${r.missing} |`,
    );
  }
  md.push("");
}

md.push("## Not auto-grouped (remain separate products)");
md.push("");
md.push(
  "These had no clear multi-SKU family under the rules above. They stay as-is unless you manually assign a family.",
);
md.push("");
for (const p of uncovered.slice(0, 60)) {
  const bits = [
    p.capacityMl != null ? `${p.capacityMl}ml` : null,
    p.flow,
    p.colour,
    p.ageLabel ? `age ${p.ageLabel}` : null,
  ].filter(Boolean);
  md.push(
    `- **${p.name}** (\`${p.slug}\`) — ${bits.join(" · ") || "no size/capacity/flow/colour signal"} · stock: ${stockCell(p)}`,
  );
}
if (uncovered.length > 60) {
  md.push(`- …and ${uncovered.length - 60} more (see JSON).`);
}

md.push("");
md.push("## Next step (blocked on approval)");
md.push("");
md.push(
  "After you approve specific families/axes, apply verified `sizeVariations` (or a dedicated flow/capacity axis) only to those products, without changing URLs of sibling listings until you decide merge vs keep-separate redirects.",
);

fs.writeFileSync(mdPath, md.join("\n"), "utf8");
fs.writeFileSync(
  jsonPath,
  JSON.stringify(
    {
      summary,
      families: families.map((f) => ({
        productFamily: f.productFamily,
        axis: f.axis,
        confidence: f.confidence,
        note: f.note,
        members: f.members.map((p) => ({
          slug: p.slug,
          name: p.name,
          modelCodes: p.modelCodes,
          value: f.valueFor(p),
          price: p.price,
          stock: stockCell(p),
          missing: missingFor(p, f.extraMissing?.(p) || []),
        })),
      })),
      previewRows,
      uncovered: uncovered.map((p) => ({
        slug: p.slug,
        name: p.name,
        capacityMl: p.capacityMl,
        flow: p.flow,
        colour: p.colour,
        stock: stockCell(p),
      })),
    },
    null,
    2,
  ),
  "utf8",
);

console.log(
  JSON.stringify(
    {
      summary,
      mdPath,
      jsonPath,
      families: families.map((f) => ({
        productFamily: f.productFamily,
        axis: f.axis,
        confidence: f.confidence,
        memberCount: f.members.length,
        members: f.members.map((m) => m.slug),
      })),
    },
    null,
    2,
  ),
);
