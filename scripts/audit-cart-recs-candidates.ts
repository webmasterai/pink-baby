import { ensureCmsReady } from "../lib/cms/runtime";
import { getAllProducts } from "../content/products";

ensureCmsReady();
const store = getAllProducts();

function brief(p: (typeof store)[0]) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.pricing?.price ?? null,
    available: p.available,
    image: Boolean(p.image),
    cats: p.categorySlugs,
    age: p.ageSuitability,
    linked: (p.linkedOptionGroups || []).map((g) => g.axis),
  };
}

const available = store.filter((p) => p.available && p.image);
const accessories = available.filter((p) =>
  p.categorySlugs.includes("accessories"),
);
const breast = available.filter((p) =>
  p.categorySlugs.includes("breast-care"),
);
const pacifiers = available.filter((p) =>
  p.categorySlugs.includes("pacifiers"),
);
const bottles = available.filter((p) =>
  p.categorySlugs.includes("feeding-bottles"),
);
const teats = available.filter((p) => p.categorySlugs.includes("teats"));

console.log(
  JSON.stringify(
    {
      available: available.length,
      accessories: accessories.slice(0, 8).map(brief),
      breast: breast.map(brief),
      pacifiers: pacifiers.slice(0, 6).map(brief),
      bottles: bottles.slice(0, 8).map(brief),
      teats: teats.slice(0, 8).map(brief),
      // Same-capacity PP vs glass (60 ml) — candidate alternatives, not auto-upsell
      sn101: brief(store.find((p) => p.slug === "pp-standard-neck-bottle-sn-101")!),
      sng121: brief(
        store.find(
          (p) => p.slug === "ultra-wide-neck-glass-feeding-bottle-wn-121-copy",
        )!,
      ),
      a01: brief(store.find((p) => p.slug === "a-01")!),
    },
    null,
    2,
  ),
);
