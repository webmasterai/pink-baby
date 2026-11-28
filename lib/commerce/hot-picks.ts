import type { Product } from "@/content/products-client";

/** Merchandising roots preferred for category diversity (sale is a weak bucket). */
const ROOT_CATEGORIES = new Set([
  "feeding-bottles",
  "breast-care",
  "pacifiers",
  "teats",
  "accessories",
]);

export function resolveHotPicksCategory(product: Product): string {
  const primary = (product.categorySlug || "").trim();
  if (ROOT_CATEGORIES.has(primary)) return primary;
  for (const slug of product.categorySlugs || []) {
    const s = (slug || "").trim();
    if (ROOT_CATEGORIES.has(s)) return s;
  }
  return primary || "uncategorized";
}

/**
 * Verified family key from linked capacity/colour/flow groups across the pool.
 * Unlinked products stay unique by id — never dedupe by image.
 */
export function buildProductFamilyKeys(
  products: Product[],
): Map<string, string> {
  const parent = new Map<string, string>();

  function find(x: string): string {
    let cur = x;
    while (parent.get(cur) && parent.get(cur) !== cur) {
      cur = parent.get(cur)!;
    }
    if (!parent.has(x)) parent.set(x, cur);
    // path compression
    let walk = x;
    while (walk !== cur) {
      const next = parent.get(walk) || walk;
      parent.set(walk, cur);
      walk = next;
    }
    return cur;
  }

  function union(a: string, b: string) {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    // Deterministic: lexicographically smaller root wins
    if (ra < rb) parent.set(rb, ra);
    else parent.set(ra, rb);
  }

  for (const product of products) {
    const self = (product.slug || "").trim().toLowerCase();
    if (!self) continue;
    if (!parent.has(self)) parent.set(self, self);
    const linked = new Set<string>([self]);
    for (const group of product.linkedOptionGroups || []) {
      for (const opt of group.options || []) {
        const slug = (opt.slug || "").trim().toLowerCase();
        if (slug) linked.add(slug);
      }
    }
    if (linked.size < 2) continue;
    const list = [...linked];
    for (let i = 1; i < list.length; i++) {
      union(list[0]!, list[i]!);
    }
  }

  // Canonical key = sorted members of the component (for linked) or id:productId
  const membersByRoot = new Map<string, Set<string>>();
  for (const product of products) {
    const self = (product.slug || "").trim().toLowerCase();
    if (!self || !parent.has(self)) continue;
    const root = find(self);
    let set = membersByRoot.get(root);
    if (!set) {
      set = new Set();
      membersByRoot.set(root, set);
    }
    set.add(self);
  }

  const out = new Map<string, string>();
  for (const product of products) {
    const self = (product.slug || "").trim().toLowerCase();
    if (!self || !parent.has(self)) {
      out.set(product.id, `id:${product.id}`);
      continue;
    }
    const root = find(self);
    const members = membersByRoot.get(root);
    if (!members || members.size < 2) {
      out.set(product.id, `id:${product.id}`);
      continue;
    }
    out.set(product.id, `linked:${[...members].sort().join("|")}`);
  }
  return out;
}

export function productFamilyKey(
  product: Product,
  familyKeys?: Map<string, string>,
): string {
  if (familyKeys?.has(product.id)) return familyKeys.get(product.id)!;
  const alone = buildProductFamilyKeys([product]);
  return alone.get(product.id) || `id:${product.id}`;
}

function isPurchasable(product: Product): boolean {
  return product.available === true;
}

/**
 * Within a family, prefer newest published available product (source is newest-first).
 */
export function pickFamilyRepresentative(
  members: Product[],
): Product | null {
  if (!members.length) return null;
  const available = members.filter(isPurchasable);
  return available[0] ?? members[0] ?? null;
}

/**
 * Four distinct families from the /sale source (already newest-first).
 * Favours different categories when available; never uses image dedupe.
 */
export function selectHotPicksProducts(
  saleProducts: Product[],
  limit = 4,
): Product[] {
  if (limit <= 0 || saleProducts.length === 0) return [];

  const familyKeys = buildProductFamilyKeys(saleProducts);
  const byFamily = new Map<string, Product[]>();

  for (const product of saleProducts) {
    const key = familyKeys.get(product.id) || `id:${product.id}`;
    let list = byFamily.get(key);
    if (!list) {
      list = [];
      byFamily.set(key, list);
    }
    list.push(product);
  }

  // Representatives in sale order (first time each family appears).
  const representatives: { family: string; product: Product; category: string }[] =
    [];
  const seenFamily = new Set<string>();
  for (const product of saleProducts) {
    const family = familyKeys.get(product.id) || `id:${product.id}`;
    if (seenFamily.has(family)) continue;
    seenFamily.add(family);
    const members = byFamily.get(family) || [product];
    const rep = pickFamilyRepresentative(members);
    if (!rep) continue;
    representatives.push({
      family,
      product: rep,
      category: resolveHotPicksCategory(rep),
    });
  }

  const selected: Product[] = [];
  const usedFamilies = new Set<string>();
  const usedCategories = new Set<string>();

  // Pass 1: favour distinct categories.
  for (const row of representatives) {
    if (selected.length >= limit) break;
    if (usedFamilies.has(row.family)) continue;
    if (usedCategories.has(row.category)) continue;
    selected.push(row.product);
    usedFamilies.add(row.family);
    usedCategories.add(row.category);
  }

  // Pass 2: fill with remaining distinct families (sale order).
  for (const row of representatives) {
    if (selected.length >= limit) break;
    if (usedFamilies.has(row.family)) continue;
    selected.push(row.product);
    usedFamilies.add(row.family);
  }

  return selected.slice(0, limit);
}

export function getHotPicksSelectionReport(
  saleProducts: Product[],
  limit = 4,
): Array<{
  id: string;
  name: string;
  family: string;
  category: string;
}> {
  const familyKeys = buildProductFamilyKeys(saleProducts);
  return selectHotPicksProducts(saleProducts, limit).map((p) => ({
    id: p.id,
    name: p.name,
    family: familyKeys.get(p.id) || `id:${p.id}`,
    category: resolveHotPicksCategory(p),
  }));
}
