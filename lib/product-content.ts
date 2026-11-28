import { toSafePlainText } from "@/lib/sanitize-html";

export type SpecRow = { label: string; value: string };

export type ContentBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

export type ParsedProductContent = {
  blocks: ContentBlock[];
  specs: SpecRow[];
  plain: string;
};

const SPEC_LABELS = [
  "Quantity",
  "Capacity",
  "Material",
  "Flow",
  "Flow Size",
  "Age",
  "Size",
  "Colour",
  "Color",
  "Neck",
  "Type",
  "Pack",
  "Pieces",
];

const HEADING_CANDIDATES = [
  "Further Details",
  "Increased Comfort by Ergonomic Shape",
  "Easy To Use, Clean and Assemble",
  "BPA Free",
  "Ribbed Design for Uninterrupted Feeding",
  "Innovative anti-colic Valve",
  "Innovated for your child",
];

function decodeEntities(text: string): string {
  return toSafePlainText(text, 20_000);
}

function extractSkuFromName(name: string): string | null {
  const m = name.match(/\(([A-Za-z0-9][A-Za-z0-9\-\/]+)\)\s*$/);
  return m?.[1] ?? null;
}

/** Prefer catalog SKU; fall back to parenthetical code in the product name. */
export function displaySku(sku: string | null | undefined, name: string): string | null {
  if (sku && sku.trim()) return sku.trim();
  return extractSkuFromName(name);
}

function pullSpecs(text: string): { specs: SpecRow[]; remainder: string } {
  const specs: SpecRow[] = [];
  let remainder = text;

  // Prefer tight capacity capture so marketing copy is not swallowed.
  const capacity = remainder.match(/\bCapacity\s*[:=]\s*(\d+\s*ml)\b/i);
  if (capacity?.[0] && capacity[1]) {
    specs.push({ label: "Capacity", value: capacity[1].replace(/\s+/g, " ") });
    remainder = remainder.replace(capacity[0], " ");
  }

  const stopAhead = `(?:${SPEC_LABELS.join("|")})\\s*[:=]|Increased Comfort|Easy To Use|BPA Free|SOFT SILICON|Ribbed Design|Innovative anti-colic|Innovated for`;
  for (const label of SPEC_LABELS) {
    if (/capacity/i.test(label) && specs.some((s) => /capacity/i.test(s.label))) {
      continue;
    }
    const re = new RegExp(
      `${label}\\s*[:=]\\s*([^\\n]+?)(?=${stopAhead}|$)`,
      "i",
    );
    const m = remainder.match(re);
    if (m?.[1]) {
      const value = m[1].trim().replace(/\s+/g, " ");
      if (value && value.length < 120) {
        specs.push({ label, value });
        remainder = remainder.replace(m[0], " ");
      }
    }
  }

  // Capacity like "240 ml" near feeding bottle without label
  if (!specs.some((s) => /capacity/i.test(s.label))) {
    const cap = text.match(/\b(\d+\s*ml)\b/i);
    if (cap?.[1]) specs.push({ label: "Capacity", value: cap[1] });
  }

  // Fold common teat/nipple blurbs into remainder cleanly (shown as PDP highlights).
  remainder = remainder
    .replace(/\bSOFT\s+SILICON(?:E)?\s+(?:SLOW|MEDIUM|FAST|VARIABLE)\s+FLOW\s+(?:TEAT|NIPPLE)\s*\d*\s*M\+?/gi, " ")
    .replace(/\bSOFT\s+SILICON(?:E)?\b/gi, " ");

  return { specs, remainder: remainder.replace(/\s+/g, " ").trim() };
}

function splitIntoBlocks(text: string): ContentBlock[] {
  if (!text) return [];

  let working = text;
  // Insert breaks before known marketing headings that appear mid-paragraph
  for (const heading of HEADING_CANDIDATES) {
    const re = new RegExp(`(${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    working = working.replace(re, "\n\n$1\n");
  }

  // Break before Title Case phrases that look like section titles (3+ words, capitalised)
  working = working.replace(
    /(?<=[.!?])\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){1,8})\s+(?=[A-Z])/g,
    "\n\n$1\n",
  );

  const chunks = working
    .split(/\n+/)
    .map((c) => c.trim())
    .filter(Boolean)
    // Drop orphan teat/age crumbs left after flow/spec extraction.
    .filter((c) => !/^(?:teat|nipple)\s*\d*\s*m\+?\.?$/i.test(c));

  const blocks: ContentBlock[] = [];
  for (const chunk of chunks) {
    const isHeading =
      HEADING_CANDIDATES.some((h) => chunk.toLowerCase().startsWith(h.toLowerCase())) ||
      (chunk.length < 80 &&
        !/[.!?]$/.test(chunk) &&
        /^[A-Z]/.test(chunk) &&
        chunk.split(/\s+/).length <= 10);

    if (isHeading && chunk.toLowerCase() !== "further details") {
      blocks.push({ type: "heading", text: chunk.replace(/\*$/, "").trim() });
      continue;
    }

    // Bullet-like semicolon or " - " lists
    if ((chunk.match(/;/g) || []).length >= 2) {
      const items = chunk
        .split(";")
        .map((i) => i.trim())
        .filter((i) => i.length > 2);
      if (items.length >= 3) {
        blocks.push({ type: "list", items });
        continue;
      }
    }

    // Split long walls into sentences groups
    const sentences = chunk.split(/(?<=[.!?])\s+/).filter(Boolean);
    if (sentences.length > 4) {
      for (let i = 0; i < sentences.length; i += 2) {
        blocks.push({
          type: "paragraph",
          text: sentences.slice(i, i + 2).join(" "),
        });
      }
    } else {
      blocks.push({ type: "paragraph", text: chunk });
    }
  }

  return blocks;
}

export function parseProductDescription(raw: string): ParsedProductContent {
  const plain = decodeEntities(raw || "");
  if (!plain) return { blocks: [], specs: [], plain: "" };

  const { specs, remainder } = pullSpecs(plain);
  // Drop leading "Further Details" noise
  const cleaned = remainder.replace(/^Further Details\s*/i, "").trim();
  const blocks = splitIntoBlocks(cleaned);

  return { blocks, specs, plain };
}

function blockTextLength(block: ContentBlock): number {
  if (block.type === "list") return block.items.join(" ").length;
  return block.text.length;
}

/**
 * Short description preview for PDP — returns full blocks when short enough.
 * Never clips with a fixed height; callers toggle between preview and full set.
 */
export function previewDescriptionBlocks(
  blocks: ContentBlock[],
  maxChars = 240,
  maxBlocks = 4,
): { preview: ContentBlock[]; needsMore: boolean } {
  if (blocks.length === 0) return { preview: [], needsMore: false };

  const total = blocks.reduce((sum, b) => sum + blockTextLength(b), 0);
  if (total <= maxChars && blocks.length <= maxBlocks) {
    return { preview: blocks, needsMore: false };
  }

  const preview: ContentBlock[] = [];
  let chars = 0;
  for (const block of blocks) {
    if (preview.length >= maxBlocks) break;
    const len = blockTextLength(block);
    if (preview.length > 0 && chars + len > maxChars) break;
    preview.push(block);
    chars += len;
    if (chars >= maxChars) break;
  }

  if (preview.length === 0) {
    const first = blocks[0]!;
    if (first.type === "paragraph" && first.text.length > maxChars) {
      return {
        preview: [
          {
            type: "paragraph",
            text: `${first.text.slice(0, maxChars).trim()}…`,
          },
        ],
        needsMore: true,
      };
    }
    return { preview: [first], needsMore: blocks.length > 1 };
  }

  return {
    preview,
    needsMore: preview.length < blocks.length || total > maxChars,
  };
}

function normalizeHighlight(line: string): string {
  return line.replace(/\s+/g, " ").trim();
}

function titleCaseWords(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bMl\b/g, "ml")
    .replace(/\bM\+/gi, (m) => m.toUpperCase());
}

/** Structured facts for PDP attribute tiles — never invents values. */
export type ProductHighlightFacts = {
  capacity: string | null;
  material: string | null;
  /** Short teat/flow label, e.g. "Medium flow". */
  teatFlow: string | null;
};

function extractHighlightFactsFromPlain(plain: string): ProductHighlightFacts {
  let capacity: string | null = null;
  let material: string | null = null;
  let teatFlow: string | null = null;

  const capacityMatch = plain.match(/\bCapacity\s*[:=]\s*(\d+\s*ml)\b/i);
  if (capacityMatch?.[1]) {
    capacity = capacityMatch[1].replace(/\s+/g, " ").replace(/\s*ml$/i, " ml");
  } else {
    const loose = plain.match(/\b(\d+)\s*ml\b/i);
    if (loose?.[1]) capacity = `${loose[1]} ml`;
  }

  if (/\bsoft\s+silicon(?:e)?\b/i.test(plain)) {
    material = "Soft silicone";
  } else {
    const mat = plain.match(/\bMaterial\s*[:=]\s*([^\n]+?)(?=(?:Capacity|Flow|Age|Quantity)\s*[:=]|$)/i);
    if (mat?.[1]) {
      const value = mat[1].trim().replace(/\s+/g, " ");
      if (value && value.length < 60) material = titleCaseWords(value);
    }
  }

  const flow = plain.match(
    /\b(slow|medium|fast|variable)\s+flow(?:\s+(?:teat|nipple))?\b/i,
  );
  if (flow?.[1]) {
    teatFlow = `${titleCaseWords(flow[1])} flow`;
  }

  return { capacity, material, teatFlow };
}

/**
 * Facts for attribute tiles. Prefer CMS highlights when present; otherwise
 * derive only from description text — never invent specs.
 */
export function resolveProductHighlightFacts(input: {
  description?: string | null;
  shortDescription?: string | null;
  highlights?: string[] | null;
}): ProductHighlightFacts {
  const authored = (input.highlights || [])
    .map(normalizeHighlight)
    .filter(Boolean);

  if (authored.length) {
    let capacity: string | null = null;
    let material: string | null = null;
    let teatFlow: string | null = null;
    for (const line of authored) {
      const cap = line.match(/^Capacity\s*[:=]\s*(.+)$/i);
      if (cap?.[1] && !capacity) {
        capacity = cap[1].trim();
        continue;
      }
      if (/soft\s+silicon/i.test(line) && !material) {
        material = "Soft silicone";
        continue;
      }
      if (/^Material\s*[:=]\s*(.+)$/i.test(line) && !material) {
        material = line.replace(/^Material\s*[:=]\s*/i, "").trim();
        continue;
      }
      const flow = line.match(/\b(slow|medium|fast|variable)\s+flow\b/i);
      if (flow?.[1] && !teatFlow) {
        teatFlow = `${titleCaseWords(flow[1])} flow`;
      }
    }
    return { capacity, material, teatFlow };
  }

  const raw = [input.description, input.shortDescription].filter(Boolean).join(" ");
  const plain = decodeEntities(raw || "");
  if (!plain) return { capacity: null, material: null, teatFlow: null };
  return extractHighlightFactsFromPlain(plain);
}

/**
 * Prefer CMS-authored highlights. Otherwise derive compact bullets only from
 * facts already present in the product description — never invent specs.
 */
export function resolveProductHighlights(input: {
  description?: string | null;
  shortDescription?: string | null;
  highlights?: string[] | null;
}): string[] {
  const authored = (input.highlights || [])
    .map(normalizeHighlight)
    .filter(Boolean)
    .slice(0, 8);
  if (authored.length) return authored;

  const facts = resolveProductHighlightFacts(input);
  const highlights: string[] = [];
  if (facts.capacity) highlights.push(`Capacity: ${facts.capacity}`);
  if (facts.material) highlights.push(facts.material);
  if (facts.teatFlow) highlights.push(facts.teatFlow);
  return highlights.slice(0, 6);
}

function isRawCatalogDump(text: string): boolean {
  return /^(further\s+details|quantity\s*[:=])/i.test(text.trim());
}

function factSummaryLine(input: {
  description?: string | null;
  shortDescription?: string | null;
  highlights?: string[] | null;
}): string | null {
  const facts = resolveProductHighlightFacts(input);
  const parts: string[] = [];
  if (facts.capacity && !/^n\/?a$/i.test(facts.capacity)) {
    parts.push(facts.capacity);
  }
  if (facts.material) parts.push(facts.material);
  if (facts.teatFlow) parts.push(facts.teatFlow);
  if (parts.length >= 2) return parts.join(" · ");
  if (parts.length === 1) return parts[0]!;
  return null;
}

/** True for readable sentence-case copy — not shouty catalog leftovers. */
function isCleanCardProse(text: string): boolean {
  const t = text.trim();
  if (t.length < 24 || t.length > 110) return false;
  if (isRawCatalogDump(t)) return false;
  if (/^[,;.:\-–—]/.test(t)) return false;
  if (/^(quantity|capacity|material|flow|age|size|colour|color)\s*[:=]/i.test(t)) {
    return false;
  }
  if (!/[a-z]/.test(t)) return false;
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < 4) return false;
  const shouty = words.filter((w) => /^[A-Z0-9][A-Z0-9\-/&']*$/.test(w)).length;
  if (shouty / words.length > 0.45) return false;
  return true;
}

/**
 * Concise product-card blurb from verified catalog text only.
 * Returns null when nothing clean exists — never invents claims.
 */
export function resolveCardSummary(input: {
  name?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  highlights?: string[] | null;
}): string | null {
  const short = decodeEntities(input.shortDescription || "")
    .replace(/\s+/g, " ")
    .trim();
  if (short && isCleanCardProse(short) && !isRawCatalogDump(short)) {
    return short;
  }

  const authored = (input.highlights || [])
    .map(normalizeHighlight)
    .filter((line) => line && isCleanCardProse(line) && !/^Capacity\s*[:=]/i.test(line));
  if (authored.length) {
    return authored.slice(0, 2).join(" · ");
  }

  // Prefer verified fact lines over messy imported prose dumps.
  const facts = factSummaryLine(input);
  if (facts) return facts;

  const parsed = parseProductDescription(
    [input.description, input.shortDescription].filter(Boolean).join(" "),
  );
  for (const block of parsed.blocks) {
    if (block.type !== "paragraph") continue;
    const candidates = [
      block.text.split(/(?<=[.!?])\s+/)[0]?.trim() || "",
      ...((block.text.match(
        /[A-Z][a-z][\w',()\s-]{18,90}?(?=[.]|\s+[A-Z]{2,}|\s*$)/g,
      ) as string[] | null) || []),
      block.text.trim(),
    ];
    for (const candidate of candidates) {
      if (candidate && isCleanCardProse(candidate)) return candidate;
    }
  }

  return null;
}

/**
 * True for narrow glass bottle packaging that often looks undersized in a
 * square card. Selective — not applied to all bottles.
 */
export function shouldBoostCardImage(product: {
  name?: string | null;
  slug?: string | null;
  categorySlug?: string | null;
}): boolean {
  const hay = `${product.name || ""} ${product.slug || ""}`.toLowerCase();
  return /glass\s+feeding\s+bottle|glass\s+bottle|standered-neck-glass|standard-neck-glass/.test(
    hay,
  );
}
