/**
 * Shop-by-baby-age: verified product suitability vs baby’s exact age.
 *
 * Product ranges are inclusive on both ends (e.g. 0–3 months means months 0,1,2,3).
 * Open-ended products (e.g. 6M+) have maxMonths === null and match any age >= min.
 * Matching uses the baby’s age in completed months — never a band midpoint or start-only check.
 */

export type AgeSuitability =
  | { kind: "unspecified" }
  | { kind: "all_ages" }
  | { kind: "range"; minMonths: number; maxMonths: number | null };

/** Completed months; 0 = newborn. */
export type BabyAgeMonths = number;

export const AGE_STORAGE_KEY = "pb-baby-age-v2";
export const AGE_LAST_ACTIVE_KEY = "pb-baby-age-last-active";
export const AGE_VISIT_SHOWN_KEY = "pb-baby-age-visit-shown";
export const AGE_INACTIVITY_MS = 2 * 60 * 60 * 1000;
export const AGE_QUERY_PARAM = "ageMonths";
/** Legacy group param — ignored for matching (exact months required). */
export const LEGACY_AGE_GROUP_PARAM = "babyAge";

export const AGE_MONTHS_MIN = 0;
export const AGE_MONTHS_MAX = 36;

/** Compact popup / filter presets (exact completed months). */
export const AGE_MONTH_PRESETS: Array<{ months: number; label: string }> = [
  { months: 0, label: "Newborn" },
  { months: 3, label: "3 months" },
  { months: 6, label: "6 months" },
  { months: 9, label: "9 months" },
  { months: 12, label: "12 months" },
  { months: 18, label: "18 months" },
  { months: 24, label: "24 months" },
];

export type StoredAgePreference =
  | { status: "dismissed" }
  | { status: "selected"; ageMonths: number };

export function normalizeAgeMonths(
  value: unknown,
): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) return null;
  const months = Math.floor(n);
  if (months < AGE_MONTHS_MIN || months > AGE_MONTHS_MAX) return null;
  return months;
}

export function parseAgeMonthsParam(
  value: string | string[] | undefined,
): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return normalizeAgeMonths(raw);
}

export function formatBabyAgeLabel(ageMonths: number): string {
  if (ageMonths === 0) return "Newborn (0 months)";
  if (ageMonths === 1) return "1 month";
  return `${ageMonths} months`;
}

export function normalizeAgeSuitability(input: {
  ageAllAges?: boolean | null;
  ageMinMonths?: number | null;
  ageMaxMonths?: number | null;
}): AgeSuitability {
  if (input.ageAllAges) return { kind: "all_ages" };
  const min =
    input.ageMinMonths != null && Number.isFinite(input.ageMinMonths)
      ? Math.max(0, Math.floor(input.ageMinMonths))
      : null;
  const maxRaw =
    input.ageMaxMonths != null && Number.isFinite(input.ageMaxMonths)
      ? Math.max(0, Math.floor(input.ageMaxMonths))
      : null;
  if (min == null) return { kind: "unspecified" };
  const max = maxRaw != null && maxRaw < min ? min : maxRaw;
  return { kind: "range", minMonths: min, maxMonths: max };
}

/**
 * True when the verified product range includes this exact completed-month age.
 * Requires both minMonths and maxMonths (missing maxMonths is not treated as
 * unlimited and is excluded until mapped).
 * Unspecified never matches. All-ages always matches.
 */
export function productSuitableForAgeMonths(
  suitability: AgeSuitability,
  ageMonths: number,
): boolean {
  const age = normalizeAgeMonths(ageMonths);
  if (age == null) return false;
  if (suitability.kind === "unspecified") return false;
  if (suitability.kind === "all_ages") return true;
  const { minMonths, maxMonths } = suitability;
  if (age < minMonths) return false;
  if (maxMonths == null || age > maxMonths) return false;
  return true;
}

/**
 * Customer-facing age copy. Open-ended minima stay open-ended
 * (e.g. 3M+ → “3 months and older”, never an invented 3–6 range).
 */
export function formatAgeSuitabilityLabel(
  suitability: AgeSuitability,
): string | null {
  if (suitability.kind === "unspecified") return null;
  if (suitability.kind === "all_ages") return "Suitable for all ages";
  const { minMonths, maxMonths } = suitability;
  if (maxMonths == null) {
    if (minMonths === 0) return "From birth";
    return `For babies ${minMonths} months and older`;
  }
  if (minMonths === maxMonths) {
    return `For babies aged ${minMonths} months`;
  }
  return `For babies aged ${minMonths}–${maxMonths} months`;
}

/**
 * Full informational sentence for PDP / Quick View (never invents age from capacity).
 */
export function formatAgeSuitabilitySentence(
  suitability: AgeSuitability,
): string | null {
  if (suitability.kind === "unspecified") return null;
  if (suitability.kind === "all_ages") return "Suitable for all ages.";
  const { minMonths, maxMonths } = suitability;
  if (maxMonths == null) {
    if (minMonths === 0) return "Suitable from birth.";
    return `Suitable for babies ${minMonths} months and older.`;
  }
  if (minMonths === maxMonths) {
    return `Suitable for babies aged ${minMonths} months.`;
  }
  return `Suitable for babies aged ${minMonths}–${maxMonths} months.`;
}

/**
 * Extract only explicit manufacturer age markings.
 * Never treats bottle capacity in ml as age. Does not invent values.
 */
export function extractVerifiedAgeFromText(input: {
  name?: string | null;
  shortDescription?: string | null;
  description?: string | null;
}): AgeSuitability {
  const shortDescription = input.shortDescription || "";
  const description = input.description || "";
  // Never invent age from the product name alone — only manufacturer text in
  // short/full description (name may supply teat/flow context, not age digits).
  const corpus = [shortDescription, description].filter(Boolean).join("\n");
  if (!corpus.trim()) return { kind: "unspecified" };

  if (/\b(all\s+ages|any\s+age|suitable\s+for\s+all\s+ages)\b/i.test(corpus)) {
    return { kind: "all_ages" };
  }

  // Strip ml capacities so "240 ml" cannot be read as months.
  const cleaned = corpus.replace(/\b\d+\s*ml\b/gi, " ");
  const contextBlob = [cleaned, input.name || ""].join("\n");

  const candidates: Array<{ min: number; max: number | null; score: number }> =
    [];

  function push(min: number, max: number | null, score: number) {
    if (!Number.isFinite(min) || min < 0 || min > 60) return;
    if (max != null && (!Number.isFinite(max) || max < min || max > 72)) return;
    candidates.push({ min, max, score });
  }

  // Ranges: 0-3 M, 0–6 months, 6-18 Month
  for (const m of cleaned.matchAll(
    /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s*(?:months?|m)\b(?:\s*\+|\s*above)?/gi,
  )) {
    push(Number(m[1]), Number(m[2]), 30);
  }

  // Open-ended: 6M+, 9 months +, 9 months + above, 12 months and above
  for (const m of cleaned.matchAll(
    /\b(\d{1,2})\s*(?:months?|m)\s*(?:\+\s*(?:above)?|and\s+above|above)\b/gi,
  )) {
    push(Number(m[1]), null, 25);
  }

  // Pacifier-style "Capacity : 0-6 Month" (months, not ml — already stripped ml)
  for (const m of cleaned.matchAll(
    /\bCapacity\s*[:=]\s*(\d{1,2})\s*[-–]\s*(\d{1,2})\s*months?\b/gi,
  )) {
    push(Number(m[1]), Number(m[2]), 28);
  }

  // Compact teat/flow stage marks in description when FLOW / TEAT context exists
  if (
    /\b(flow|teat|nipple|pacifier|pascifer|orthodontic)\b/i.test(contextBlob)
  ) {
    for (const m of cleaned.matchAll(
      /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s*m\b/gi,
    )) {
      push(Number(m[1]), Number(m[2]), 20);
    }
    for (const m of cleaned.matchAll(/\b(\d{1,2})\s*m\+/gi)) {
      push(Number(m[1]), null, 18);
    }
  }

  if (!candidates.length) return { kind: "unspecified" };
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0]!;
  return {
    kind: "range",
    minMonths: best.min,
    maxMonths: best.max,
  };
}

export function resolveProductAgeSuitability(input: {
  name?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  ageAllAges?: boolean | null;
  ageMinMonths?: number | null;
  ageMaxMonths?: number | null;
  /** When true, skip text extraction (CMS explicitly unclassified). */
  ageReviewed?: boolean | null;
}): AgeSuitability {
  const stored = normalizeAgeSuitability(input);
  if (stored.kind !== "unspecified") return stored;
  if (input.ageReviewed) return { kind: "unspecified" };
  return extractVerifiedAgeFromText(input);
}

export function readStoredAgePreference(): StoredAgePreference | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAgePreference & {
      groupId?: string;
    };
    if (parsed?.status === "dismissed") return parsed;
    if (parsed?.status === "selected") {
      const ageMonths = normalizeAgeMonths(parsed.ageMonths);
      if (ageMonths != null) return { status: "selected", ageMonths };
    }
  } catch {
    // ignore
  }
  return null;
}

export function writeStoredAgePreference(value: StoredAgePreference | null) {
  if (typeof window === "undefined") return;
  try {
    if (!value) localStorage.removeItem(AGE_STORAGE_KEY);
    else localStorage.setItem(AGE_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function readLastActiveAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AGE_LAST_ACTIVE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function writeLastActiveAt(now = Date.now()) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AGE_LAST_ACTIVE_KEY, String(now));
  } catch {
    // ignore
  }
}

export function readVisitPromptShown(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(AGE_VISIT_SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeVisitPromptShown(shown = true) {
  if (typeof window === "undefined") return;
  try {
    if (shown) sessionStorage.setItem(AGE_VISIT_SHOWN_KEY, "1");
    else sessionStorage.removeItem(AGE_VISIT_SHOWN_KEY);
  } catch {
    // ignore
  }
}

export function shouldPromptBabyAgePopup(input: {
  pathname: string;
  urlAge: number | null;
  visitShown: boolean;
  lastActiveAt: number | null;
  now?: number;
  inactivityMs?: number;
}): boolean {
  if (pathsExcludedFromAgePopup(input.pathname)) return false;
  if (input.urlAge != null) return false;
  const now = input.now ?? Date.now();
  const inactivityMs = input.inactivityMs ?? AGE_INACTIVITY_MS;
  if (
    input.lastActiveAt != null &&
    Number.isFinite(input.lastActiveAt) &&
    now - input.lastActiveAt >= inactivityMs
  ) {
    return true;
  }
  return !input.visitShown;
}

export function ageGuidanceDisclaimer(): string {
  return "Age matching is shopping guidance only, not a medical or feeding recommendation. Always follow the manufacturer’s instructions.";
}

/** Map a verified suitability into CMS product age fields. */
export function cmsAgeFieldsFromSuitability(suitability: AgeSuitability): {
  ageAllAges: boolean;
  ageMinMonths: number | null;
  ageMaxMonths: number | null;
  ageReviewed: boolean;
} {
  if (suitability.kind === "all_ages") {
    return {
      ageAllAges: true,
      ageMinMonths: null,
      ageMaxMonths: null,
      ageReviewed: true,
    };
  }
  if (suitability.kind === "range") {
    return {
      ageAllAges: false,
      ageMinMonths: suitability.minMonths,
      ageMaxMonths: suitability.maxMonths,
      ageReviewed: true,
    };
  }
  return {
    ageAllAges: false,
    ageMinMonths: null,
    ageMaxMonths: null,
    ageReviewed: false,
  };
}

export function productNeedsAgeClassification(
  suitability: AgeSuitability,
): boolean {
  return suitability.kind === "unspecified";
}

export function pathsExcludedFromAgePopup(pathname: string): boolean {
  const path = pathname.split("?")[0] || "/";
  if (path.startsWith("/admin")) return true;
  if (path === "/cart" || path.startsWith("/cart/")) return true;
  if (path === "/checkout" || path.startsWith("/checkout/")) return true;
  if (path === "/account" || path.startsWith("/account/")) return true;
  if (path === "/forgot-password" || path === "/reset-password") return true;
  return false;
}

export function ageMonthOptions(): number[] {
  const out: number[] = [];
  for (let m = AGE_MONTHS_MIN; m <= AGE_MONTHS_MAX; m++) out.push(m);
  return out;
}
