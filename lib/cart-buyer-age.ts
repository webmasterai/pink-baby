import {
  AGE_MONTHS_MAX,
  AGE_MONTHS_MIN,
  formatBabyAgeLabel,
  normalizeAgeMonths,
  readStoredAgePreference,
} from "@/lib/baby-age";

/**
 * Customer-entered “buying for” age — never inferred from product suitability.
 * Snapshot on each cart/order line; different ages stay as separate lines.
 */
export type CartBuyerBabyAge =
  | { kind: "months"; months: number }
  | { kind: "gift_or_unsure" };

export function normalizeBuyerBabyAge(
  value: unknown,
): CartBuyerBabyAge | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { kind?: unknown; months?: unknown };
  if (raw.kind === "gift_or_unsure") return { kind: "gift_or_unsure" };
  if (raw.kind === "months") {
    const months = normalizeAgeMonths(raw.months);
    if (months == null) return null;
    return { kind: "months", months };
  }
  return null;
}

/** Stable JSON for DB uniqueness / line keys. */
export function serializeBuyerBabyAge(age: CartBuyerBabyAge): string {
  if (age.kind === "gift_or_unsure") {
    return JSON.stringify({ kind: "gift_or_unsure" });
  }
  return JSON.stringify({ kind: "months", months: age.months });
}

export function parseBuyerBabyAgeJson(
  raw: string | null | undefined,
): CartBuyerBabyAge | null {
  if (!raw || !String(raw).trim()) return null;
  try {
    return normalizeBuyerBabyAge(JSON.parse(String(raw)));
  } catch {
    return null;
  }
}

export function buyerBabyAgeLineKey(
  age?: CartBuyerBabyAge | null,
): string {
  if (!age) return "unset";
  if (age.kind === "gift_or_unsure") return "gift";
  return `m${age.months}`;
}

export function formatBuyerBabyAgeLabel(age: CartBuyerBabyAge): string {
  if (age.kind === "gift_or_unsure") return "Not sure / Buying as a gift";
  return formatBabyAgeLabel(age.months);
}

export function buyerBabyAgeMonthsOptions(): number[] {
  const out: number[] = [];
  for (let m = AGE_MONTHS_MIN; m <= AGE_MONTHS_MAX; m++) out.push(m);
  return out;
}

/**
 * For one-click add (card / wishlist) when the PDP age UI is not shown:
 * use the stored age popup preference when available, otherwise gift / not sure.
 * Never infers from product suitability.
 */
export function resolveQuickAddBuyerBabyAge(): CartBuyerBabyAge {
  const stored = readStoredAgePreference();
  if (stored?.status === "selected") {
    return { kind: "months", months: stored.ageMonths };
  }
  return { kind: "gift_or_unsure" };
}
