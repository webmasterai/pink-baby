import type {
  PromoCampaign,
  PromoCampaignsPayload,
  PromoCampaignStatus,
} from "@/lib/cms/types";
import {
  normalizeStoreDateString,
  storeTodayDateString,
} from "@/lib/store-time";

export const PROMO_DISMISS_SESSION_KEY = "pb-promo-dismissed-v1";

export function pathsExcludedFromPromoPopup(pathname: string): boolean {
  const path = pathname.split("?")[0] || "/";
  if (path.startsWith("/admin")) return true;
  if (path === "/checkout" || path.startsWith("/checkout/")) return true;
  if (path === "/account" || path.startsWith("/account/")) return true;
  if (path === "/login" || path === "/register") return true;
  if (path === "/forgot-password" || path === "/reset-password") return true;
  return false;
}

export type NormalizePromoOptions = {
  /** Preserve leading/trailing spaces & line breaks while editing in admin inputs. */
  preserveInput?: boolean;
};

export function normalizePromoCampaignsPayload(
  raw: unknown,
  opts?: NormalizePromoOptions,
): PromoCampaignsPayload {
  const campaignsIn =
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as PromoCampaignsPayload).campaigns)
      ? (raw as PromoCampaignsPayload).campaigns
      : [];
  const campaigns: PromoCampaign[] = [];
  const seen = new Set<string>();
  for (const item of campaignsIn) {
    const c = normalizePromoCampaign(item, opts);
    if (!c || seen.has(c.id)) continue;
    seen.add(c.id);
    campaigns.push(c);
  }
  return { campaigns };
}

export function normalizePromoCampaign(
  raw: unknown,
  opts?: NormalizePromoOptions,
): PromoCampaign | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id || "").trim();
  if (!id) return null;
  const preserveInput = opts?.preserveInput === true;
  const rawTitle = String(r.title ?? "");
  const rawMessage = String(r.message ?? "");
  const rawImageAlt = String(r.imageAlt ?? "");
  const rawOfferBadge = String(r.offerBadge ?? "");
  const rawCtaLabel = String(r.ctaLabel ?? "");

  const title = preserveInput ? rawTitle : rawTitle.trim();
  const message = preserveInput ? rawMessage : rawMessage.trim();
  const image = String(r.image || "").trim();
  const imageAlt = preserveInput ? rawImageAlt : rawImageAlt.trim();
  const offerBadge = preserveInput ? rawOfferBadge : rawOfferBadge.trim();
  const imageFit = r.imageFit === "cover" ? "cover" : "contain";
  const imageObjectPosition = String(r.imageObjectPosition || "")
    .trim()
    .slice(0, 40);
  const ctaLabel = preserveInput ? rawCtaLabel : rawCtaLabel.trim() || "Shop now";
  const ctaHref = preserveInput
    ? String(r.ctaHref ?? "")
    : sanitizeCtaHref(String(r.ctaHref || "").trim());
  const discountRuleIdsRaw = Array.isArray(r.discountRuleIds)
    ? r.discountRuleIds
    : [];
  const discountRuleIds: string[] = [];
  const seenRules = new Set<string>();
  for (const rawId of discountRuleIdsRaw) {
    const ruleId = String(rawId || "").trim();
    if (!ruleId || seenRules.has(ruleId)) continue;
    seenRules.add(ruleId);
    discountRuleIds.push(ruleId);
  }
  const startsOn = normalizeStoreDateString(
    r.startsOn == null ? null : String(r.startsOn),
  );
  const endsOn = normalizeStoreDateString(
    r.endsOn == null ? null : String(r.endsOn),
  );
  const priorityRaw = Number(r.priority);
  const priority = Number.isFinite(priorityRaw) ? Math.trunc(priorityRaw) : 0;
  return {
    id,
    title,
    message,
    image,
    imageAlt,
    offerBadge,
    imageFit,
    imageObjectPosition,
    ctaLabel,
    ctaHref: preserveInput ? ctaHref : ctaHref || "/sale",
    discountRuleIds,
    startsOn,
    endsOn,
    enabled: r.enabled === true,
    priority,
  };
}

function sanitizeCtaHref(href: string): string {
  if (!href) return "";
  if (href.startsWith("/")) return href;
  try {
    const u = new URL(href);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {
    // fall through
  }
  return "";
}

/** Inclusive store-timezone date window. */
export function isCampaignActiveOnDate(
  campaign: Pick<PromoCampaign, "enabled" | "startsOn" | "endsOn">,
  today: string,
): boolean {
  if (!campaign.enabled) return false;
  if (campaign.startsOn && today < campaign.startsOn) return false;
  if (campaign.endsOn && today > campaign.endsOn) return false;
  return true;
}

/**
 * Derived schedule status for admin chips (Asia/Karachi calendar dates).
 */
export function deriveCampaignStatus(
  campaign: Pick<PromoCampaign, "enabled" | "startsOn" | "endsOn">,
  today: string = storeTodayDateString(),
): PromoCampaignStatus {
  if (!campaign.enabled) return "disabled";
  if (campaign.endsOn && today > campaign.endsOn) return "expired";
  if (campaign.startsOn && today < campaign.startsOn) return "scheduled";
  return "active";
}

/**
 * Pick one campaign among overlaps: highest priority, then later startsOn, then id.
 */
export function selectActivePromoCampaign(
  campaigns: PromoCampaign[],
  today: string = storeTodayDateString(),
  opts?: { preferId?: string | null },
): PromoCampaign | null {
  const preferId = opts?.preferId?.trim() || null;
  const eligible = campaigns.filter((c) => isCampaignActiveOnDate(c, today));
  if (preferId) {
    const preferred = eligible.find((c) => c.id === preferId);
    if (preferred) return preferred;
  }
  if (!eligible.length) return null;
  const ranked = [...eligible].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const as = a.startsOn || "";
    const bs = b.startsOn || "";
    if (bs !== as) return bs.localeCompare(as);
    return a.id.localeCompare(b.id);
  });
  return ranked[0] ?? null;
}

export function createEmptyPromoCampaign(id: string): PromoCampaign {
  return {
    id,
    title: "",
    message: "",
    image: "",
    imageAlt: "",
    offerBadge: "",
    imageFit: "contain",
    imageObjectPosition: "",
    ctaLabel: "Shop the offers",
    ctaHref: `/offers/${encodeURIComponent(id)}`,
    discountRuleIds: [],
    startsOn: storeTodayDateString(),
    endsOn: null,
    enabled: false,
    priority: 0,
  };
}

export function readDismissedPromoIds(
  raw: string | null | undefined,
): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((x): x is string => typeof x === "string" && !!x.trim()),
    );
  } catch {
    return new Set();
  }
}

export function writeDismissedPromoIds(ids: Iterable<string>): string {
  return JSON.stringify([...new Set(ids)]);
}

/** End of `endsOn` calendar day in store TZ, as ISO for countdown (optional). */
export function campaignEndsAtIso(endsOn: string | null | undefined): string | null {
  const day = normalizeStoreDateString(endsOn ?? null);
  if (!day) return null;
  // End of inclusive calendar day Asia/Karachi ≈ 18:59:59.999 UTC previous offset handling:
  // Represent as local end-of-day string; client countdown parses as Date.
  return `${day}T23:59:59+05:00`;
}
