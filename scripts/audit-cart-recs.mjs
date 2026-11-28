import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const code = `
import { ensureCmsReady } from "./lib/cms/runtime.ts";
import { listPublishedProducts, getCmsProductById, updateCmsProduct } from "./lib/cms/products.ts";
import { getAllProducts } from "./content/products.ts";

ensureCmsReady();
const cms = listPublishedProducts();
const store = getAllProducts();
let withUp = 0;
let withCross = 0;
const samples = [];
for (const p of cms) {
  const u = p.upsellProductIds || [];
  const c = p.crossSellProductIds || [];
  if (u.length) withUp++;
  if (c.length) withCross++;
  if ((u.length || c.length) && samples.length < 8) {
    samples.push({ id: p.id, slug: p.slug, name: p.name, u, c });
  }
}

const byCat = {};
const linked = [];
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
        options: g.options.map((o) => o.slug),
      })),
      price: p.pricing?.price ?? null,
      available: p.available,
      age: p.ageSuitability,
    });
  }
}

console.log(JSON.stringify({
  cmsPublished: cms.length,
  storefront: store.length,
  withUp,
  withCross,
  samples,
  idOverlap: store.filter((p) => cms.some((c) => c.id === p.id)).length,
  byCat,
  linkedFamilies: linked.length,
  linkedSample: linked.slice(0, 12),
  firstStore: store.slice(0, 3).map((p) => ({
    id: p.id,
    slug: p.slug,
    u: p.upsellProductIds,
    c: p.crossSellProductIds,
  })),
}, null, 2));
`;

const r = spawnSync(
  process.execPath,
  ["--import", "tsx", "-e", code],
  { cwd: root, encoding: "utf8", env: process.env },
);
process.stdout.write(r.stdout || "");
process.stderr.write(r.stderr || "");
process.exit(r.status ?? 1);
