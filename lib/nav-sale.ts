function normalizeNavPath(href: string): string {
  const path = (href.split("?")[0] || "/").trim() || "/";
  if (path === "/") return "/";
  return path.replace(/\/+$/, "").toLowerCase();
}

/** True when a nav item is the Sale destination (CMS or /sale). */
export function isSaleNavHref(href: string, saleHref = "/sale"): boolean {
  const target = normalizeNavPath(saleHref || "/sale");
  const path = normalizeNavPath(href);
  return path === target || path === "/sale";
}
