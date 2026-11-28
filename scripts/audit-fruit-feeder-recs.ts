import { ensureCmsReady } from "../lib/cms/runtime";
import { listPublishedProducts } from "../lib/cms/products";

ensureCmsReady();
const all = listPublishedProducts();
const feeders = all.filter(
  (p) =>
    /fruit\s*feeder|friut\s*feeder/i.test(p.name) ||
    /fruit-feeder|friut-feeder/i.test(p.slug),
);

function show(p: (typeof all)[number]) {
  const text = `${p.shortDescription || ""}\n${p.description || ""}`;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    available: p.available,
    price: p.pricing?.price,
    cats: p.categorySlugs,
    groups: p.linkedOptionGroups || [],
    age: {
      min: p.ageMinMonths,
      max: p.ageMaxMonths,
      all: p.ageAllAges,
      reviewed: p.ageReviewed,
    },
    up: p.upsellProductIds,
    cross: p.crossSellProductIds,
    related: p.relatedProductIds,
    hits: text.match(
      /silicone|mesh|size|small|medium|large|BPA|age|month|pacifier|teether|feeder|capacity|ml/gi,
    ),
    descSnippet: text.replace(/\s+/g, " ").trim().slice(0, 280),
  };
}

const accessories = all.filter(
  (p) =>
    p.available &&
    (p.categorySlugs || []).includes("accessories") &&
    !/fruit|friut/i.test(p.name),
);

console.log(
  JSON.stringify(
    {
      feeders: feeders.map(show),
      otherAccessories: accessories.slice(0, 20).map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        price: p.pricing?.price,
        snippet: `${p.shortDescription || ""} ${p.description || ""}`
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 160),
      })),
      pacifiers: all
        .filter(
          (p) =>
            p.available && (p.categorySlugs || []).includes("pacifiers"),
        )
        .slice(0, 8)
        .map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          age: [p.ageMinMonths, p.ageMaxMonths],
        })),
    },
    null,
    2,
  ),
);
