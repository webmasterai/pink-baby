/**
 * Cross-product option links (capacity / colour / flow).
 * Each option points at an existing catalog product URL — no duplicate SKUs.
 *
 * Colour extends the same linked-option model with optional swatch/image metadata
 * and a per-product `colourVariationsEnabled` gate (default off). Colour options
 * never create a parallel stock pool; sibling products keep their own
 * sizeVariations / SKU / price / stock.
 */

export type LinkedOptionAxis = "capacity" | "colour" | "flow";

export type LinkedOptionGalleryImage = {
  src: string;
  alt: string;
};

export type LinkedOption = {
  /** Display value, e.g. "60 ml", "Pink", or "Slow Flow". */
  label: string;
  /** Existing product slug to open when selected. */
  slug: string;
  /**
   * Stable option id (colour axis). Preserved across renames/reorders so
   * historical references stay intact. Generated when missing.
   */
  id?: string;
  /** Optional hex swatch for colour options (#RGB / #RRGGBB). */
  hex?: string | null;
  /** Optional primary image for this colourway (CMS preview / future UI). */
  image?: string | null;
  imageAlt?: string | null;
  /** Optional extra gallery images for this colourway. */
  gallery?: LinkedOptionGalleryImage[];
  /**
   * When false, hide from storefront colour selectors but keep the row for
   * CMS history. Defaults to true when omitted.
   */
  enabled?: boolean;
};

export type LinkedOptionGroup = {
  axis: LinkedOptionAxis;
  /** Form label, e.g. "Capacity" or "Colour". */
  label: string;
  options: LinkedOption[];
};

const AXES: LinkedOptionAxis[] = ["capacity", "colour", "flow"];

function newColourOptionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `co_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `co_${Date.now().toString(36)}`;
}

/** Normalize optional hex to #RRGGBB / #RGB, or null when empty/invalid. */
export function normalizeHexColour(input: unknown): string | null {
  const raw = String(input ?? "")
    .trim()
    .toLowerCase();
  if (!raw) return null;
  const withHash = raw.startsWith("#") ? raw : `#${raw}`;
  if (/^#[0-9a-f]{3}$/.test(withHash) || /^#[0-9a-f]{6}$/.test(withHash)) {
    return withHash;
  }
  return null;
}

function normalizeGallery(input: unknown): LinkedOptionGalleryImage[] {
  if (!Array.isArray(input)) return [];
  const out: LinkedOptionGalleryImage[] = [];
  const seen = new Set<string>();
  for (const row of input) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const src = String(r.src || "").trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: String(r.alt || "").trim() });
  }
  return out;
}

/**
 * Normalize one linked option. Colour axis keeps swatch/image/enabled/id.
 * Capacity/flow keep label+slug only (extras stripped).
 */
export function normalizeLinkedOption(
  raw: unknown,
  axis: LinkedOptionAxis,
  opts?: { generateId?: () => string },
): LinkedOption | null {
  if (!raw || typeof raw !== "object") return null;
  const opt = raw as Record<string, unknown>;
  const label = String(opt.label || "").trim();
  const slug = String(opt.slug || "")
    .trim()
    .toLowerCase();
  if (!label || !slug) return null;

  if (axis !== "colour") {
    return { label, slug };
  }

  const generateId = opts?.generateId ?? newColourOptionId;
  const existingId = String(opt.id || "").trim();
  const id = existingId || generateId();
  const hex = normalizeHexColour(opt.hex);
  const image = String(opt.image || "").trim() || null;
  const imageAlt = String(opt.imageAlt || "").trim();
  const gallery = normalizeGallery(opt.gallery);
  const enabled = opt.enabled === false ? false : true;

  return {
    id,
    label,
    slug,
    hex,
    image,
    imageAlt: imageAlt || null,
    gallery,
    enabled,
  };
}

/**
 * Normalize linked option groups.
 * - capacity / flow: require ≥2 options (storefront selectors).
 * - colour: keep ≥1 valid option so CMS can save drafts while the feature
 *   toggle stays off. Storefront still requires the explicit enable flag.
 */
export function normalizeLinkedOptionGroups(input: unknown): LinkedOptionGroup[] {
  if (!Array.isArray(input)) return [];
  const groups: LinkedOptionGroup[] = [];
  const seenAxes = new Set<LinkedOptionAxis>();
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const g = raw as Record<string, unknown>;
    const axis = String(g.axis || "").toLowerCase() as LinkedOptionAxis;
    if (!AXES.includes(axis)) continue;
    // One group per axis — last write wins in CMS merge helpers.
    if (seenAxes.has(axis)) {
      const idx = groups.findIndex((x) => x.axis === axis);
      if (idx >= 0) groups.splice(idx, 1);
    }
    seenAxes.add(axis);
    const label =
      String(g.label || (axis === "colour" ? "Colour" : axis)).trim() ||
      (axis === "colour" ? "Colour" : axis);
    const optionsIn = Array.isArray(g.options) ? g.options : [];
    const options: LinkedOption[] = [];
    const seenSlugs = new Set<string>();
    const seenIds = new Set<string>();
    for (const o of optionsIn) {
      const normalized = normalizeLinkedOption(o, axis);
      if (!normalized) continue;
      if (seenSlugs.has(normalized.slug)) continue;
      seenSlugs.add(normalized.slug);
      if (axis === "colour" && normalized.id) {
        // Preserve first id on collision; regenerate duplicates.
        if (seenIds.has(normalized.id)) {
          normalized.id = newColourOptionId();
        }
        seenIds.add(normalized.id);
      }
      options.push(normalized);
    }
    const minOptions = axis === "colour" ? 1 : 2;
    if (options.length < minOptions) continue;
    groups.push({ axis, label, options });
  }
  return groups;
}

export function productHasLinkedOptions(
  groups: LinkedOptionGroup[] | null | undefined,
): boolean {
  return (groups?.length ?? 0) > 0;
}

/** Colour options that may appear on the storefront (enabled !== false). */
export function visibleColourOptions(
  group: LinkedOptionGroup | null | undefined,
): LinkedOption[] {
  if (!group || group.axis !== "colour") return [];
  return group.options.filter((o) => o.enabled !== false);
}

export function findLinkedOptionGroup(
  groups: LinkedOptionGroup[] | null | undefined,
  axis: LinkedOptionAxis,
): LinkedOptionGroup | null {
  return (groups || []).find((g) => g.axis === axis) || null;
}

/**
 * Replace or remove the colour group while preserving capacity/flow groups.
 * Pass `null` / empty options to clear colour links without touching others.
 */
export function mergeColourLinkedGroup(
  existing: LinkedOptionGroup[] | null | undefined,
  colour:
    | Pick<LinkedOptionGroup, "label" | "options">
    | LinkedOptionGroup
    | null,
): LinkedOptionGroup[] {
  const others = (existing || []).filter((g) => g.axis !== "colour");
  if (!colour) return normalizeLinkedOptionGroups(others);
  const next = normalizeLinkedOptionGroups([
    ...others,
    {
      axis: "colour" as const,
      label: colour.label || "Colour",
      options: colour.options || [],
    },
  ]);
  return next;
}

/**
 * Storefront gate: colour selector only when the product explicitly enables
 * colour variations and at least two enabled colour options exist.
 */
export function productShowsColourVariations(input: {
  colourVariationsEnabled?: boolean | null;
  linkedOptionGroups?: LinkedOptionGroup[] | null;
}): boolean {
  if (!input.colourVariationsEnabled) return false;
  const group = findLinkedOptionGroup(input.linkedOptionGroups, "colour");
  return visibleColourOptions(group).length >= 2;
}

/** Idempotent default for existing products / missing payload fields. */
export function normalizeColourVariationsEnabled(input: unknown): boolean {
  return input === true;
}
