import { homeCopy } from "@/content/pages";
import type { HomeCmsPayload } from "@/lib/cms/types";

/** Approved root catalog order for the homepage category grid (no sale). */
export const DEFAULT_HOME_CATEGORY_SLUGS = [
  "feeding-bottles",
  "breast-care",
  "pacifiers",
  "teats",
  "accessories",
] as const;

export function defaultHomeCategoryItems(): NonNullable<HomeCmsPayload["categoryItems"]> {
  return DEFAULT_HOME_CATEGORY_SLUGS.map((slug) => ({ slug }));
}

export function defaultHomeSections(): HomeCmsPayload["sections"] {
  return [
    { key: "hero", visible: true, order: 1 },
    { key: "benefits", visible: true, order: 2 },
    { key: "categories", visible: true, order: 3 },
    { key: "newArrivals", visible: true, order: 4 },
    { key: "featured", visible: true, order: 5 },
    { key: "promo", visible: true, order: 6 },
    { key: "newsletter", visible: true, order: 7 },
  ];
}

/**
 * Keep stored section visibility/order; append any missing default keys
 * (e.g. newArrivals on older homepage documents).
 */
export function mergeHomeSections(
  stored: HomeCmsPayload["sections"] | undefined,
): HomeCmsPayload["sections"] {
  const defaults = defaultHomeSections();
  if (!stored?.length) return defaults;

  const byKey = new Map(stored.map((s) => [s.key, s]));
  const out = stored.map((s) => ({ ...s }));

  for (const d of defaults) {
    if (byKey.has(d.key)) continue;
    if (d.key === "newArrivals") {
      const cat = byKey.get("categories");
      const feat = byKey.get("featured");
      const order =
        cat && feat
          ? (cat.order + feat.order) / 2
          : cat
            ? cat.order + 0.5
            : d.order;
      out.push({ key: "newArrivals", visible: true, order });
    } else {
      out.push({ ...d });
    }
  }
  return out;
}

/**
 * Merge a stored homepage payload with structural defaults.
 * - Only `undefined` keys are filled; explicit values (including `[]` and `""`) are preserved.
 * - `categoryItems` undefined -> the 5 root catalog slugs; `[]` stays empty.
 * - `featuredProductIds` undefined stays undefined (storefront falls back to the
 *   featured flag); `[]` stays empty.
 */
export function normalizeHomePayload(
  raw: Partial<HomeCmsPayload> | HomeCmsPayload | null | undefined,
): HomeCmsPayload {
  const r: Partial<HomeCmsPayload> = raw ?? {};
  const out: HomeCmsPayload = {
    sections: mergeHomeSections(r.sections),
    hero: {
      ...homeCopy.hero,
      image: "/images/hero.png",
      imageMobile: "/images/hero.png",
      ...stripUndefined(r.hero),
    },
    benefits: r.benefits ?? homeCopy.benefits.map((b) => ({ ...b })),
    categoriesHeading: r.categoriesHeading ?? homeCopy.categoriesHeading,
    categoriesSub: r.categoriesSub ?? homeCopy.categoriesSub,
    newArrivalsHeading:
      r.newArrivalsHeading ?? homeCopy.newArrivalsHeading,
    newArrivalsSub: r.newArrivalsSub ?? homeCopy.newArrivalsSub,
    featuredHeading: r.featuredHeading ?? homeCopy.featuredHeading,
    featuredSub: r.featuredSub ?? homeCopy.featuredSub,
    promo: {
      ...homeCopy.promo,
      image: "/images/care-for-baby.png",
      ...stripUndefined(r.promo),
    },
    categoryItems: r.categoryItems ?? defaultHomeCategoryItems(),
    newsletter: {
      ...homeCopy.newsletter,
      successMessage: "Thanks — you are on the list.",
      ...stripUndefined(r.newsletter),
    },
  };
  if (r.featuredProductIds !== undefined) out.featuredProductIds = r.featuredProductIds;
  return out;
}

function stripUndefined<T extends object>(obj: T | undefined): Partial<T> {
  if (!obj) return {};
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
