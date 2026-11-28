import { ensureCmsReady } from "../lib/cms/runtime";
import { listPublishedProducts } from "../lib/cms/products";
import { getAllProducts } from "../content/products";

ensureCmsReady();
const cms = listPublishedProducts();
const store = getAllProducts();
let withUp = 0;
let withCross = 0;
const samples: unknown[] = [];
for (const p of cms) {
  const u = p.upsellProductIds || [];
  const c = p.crossSellProductIds || [];
  if (u.length) withUp++;
  if (c.length) withCross++;
  if ((u.length || c.length) && samples.length < 8) {
    samples.push({ id: p.id, slug: p.slug, name: p.name, u, c });
  }
}

const byCat: Record<string, number> = {};
const linked: unknown[] = [];
for (const p of store) {
  for (const s of p.categorySlugs || []) {
    byCat[s] = (byCat[s] || 0) + 1;
  }
  const groups = p.linkedOptionGroups || [];
  if (groups.length) {
    linked.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      cats: p.categorySlugs,
      groups: groups.map((g) => ({
        axis: g.axis,
        options: g.options.map((o) => ({ label: o.label, slug: o.slug })),
      })),
      price: p.pricing?.price ?? null,
      available: p.available,
      age: p.ageSuitability,
    });
  }
}

console.log(
  JSON.stringify(
    {
      cmsPublished: cms.length,
      storefront: store.length,
      withUp,
      withCross,
      samples,
      idOverlap: store.filter((p) => cms.some((c) => c.id === p.id)).length,
      byCat,
      linkedFamilies: linked.length,
      linkedSample: linked.slice(0, 15),
      firstStore: store.slice(0, 3).map((p) => ({
        id: p.id,
        slug: p.slug,
        u: p.upsellProductIds,
        c: p.crossSellProductIds,
      })),
    },
    null,
    2,
  ),
);
