/**
 * Page-specific H1 copy for product listing surfaces (category, sale, search).
 */

const ROOT_HEADINGS: Record<string, string> = {
  "feeding-bottles": "Shop Feeding Bottles",
  "breast-care": "Shop Breast Care",
  pacifiers: "Shop Pacifiers",
  teats: "Shop Teats",
  accessories: "Shop Baby Accessories",
};

export function categoryListingHeading(
  slug: string,
  displayName: string,
): string {
  const key = slug.trim().toLowerCase();
  if (ROOT_HEADINGS[key]) return ROOT_HEADINGS[key]!;
  const name = displayName.trim() || slug;
  return `Shop ${name}`;
}

export function saleListingHeading(): string {
  return "Explore Our Latest Finds";
}

/** All-products browse vs keyword search on /search. */
export function searchListingHeading(query: string | null | undefined): string {
  const q = (query || "").trim();
  return q ? "Search Results" : "Shop All Products";
}

export function formatListingCount(total: number): string {
  return `${total} product${total === 1 ? "" : "s"}`;
}
