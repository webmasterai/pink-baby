const { ensureCmsReady } = await import("../lib/cms/runtime.ts");
const {
  getCmsProductById,
  listCmsProducts,
  updateCmsProduct,
} = await import("../lib/cms/products.ts");
const {
  productNeedsAgeClassification,
  productSuitableForAgeMonths,
  resolveProductAgeSuitability,
} = await import("../lib/baby-age.ts");
const { filterSortPaginate } = await import("../lib/catalog-query.ts");
const { getAllProducts } = await import("../content/products.ts");

ensureCmsReady();

const beforeSample = listCmsProducts({ includeArchived: true }).slice(0, 5).map((p) => ({
  id: p.id,
  name: p.name,
  price: p.pricing?.price ?? null,
  sku: p.sku,
  descriptionLen: (p.description || "").length,
}));

const unclassified = listCmsProducts().find((p) => {
  const s = resolveProductAgeSuitability(p);
  return productNeedsAgeClassification(s);
});

let savePublish = null;
if (unclassified) {
  const before = getCmsProductById(unclassified.id);
  const updated = updateCmsProduct(
    unclassified.id,
    {
      ageMinMonths: 6,
      ageMaxMonths: null,
      ageAllAges: false,
      ageReviewed: true,
    },
    "verify-script",
  );
  const reloaded = getCmsProductById(unclassified.id);
  updateCmsProduct(
    unclassified.id,
    {
      ageMinMonths: before.ageMinMonths,
      ageMaxMonths: before.ageMaxMonths,
      ageAllAges: before.ageAllAges,
      ageReviewed: before.ageReviewed,
    },
    "verify-script",
  );
  const restored = getCmsProductById(unclassified.id);
  savePublish = {
    product: unclassified.name,
    wrote: {
      ageMinMonths: updated.ageMinMonths,
      ageReviewed: updated.ageReviewed,
    },
    reloadedMatch:
      reloaded.ageMinMonths === 6 && reloaded.ageReviewed === true,
    restoredMatch:
      restored.ageMinMonths === before.ageMinMonths &&
      restored.ageReviewed === before.ageReviewed,
    preservedCore:
      restored.name === before.name &&
      restored.sku === before.sku &&
      (restored.pricing?.price ?? null) === (before.pricing?.price ?? null),
  };
}

const all = getAllProducts();
const mapped = all.filter((p) => p.ageSuitability.kind !== "unspecified");
const unknown = all.filter((p) => p.ageSuitability.kind === "unspecified");

const product09 = mapped.find(
  (p) =>
    p.ageSuitability.kind === "range" &&
    p.ageSuitability.minMonths === 0 &&
    p.ageSuitability.maxMonths != null &&
    p.ageSuitability.maxMonths >= 6 &&
    p.ageSuitability.maxMonths < 12,
);

const ambiguityCheck = product09
  ? {
      name: product09.name,
      range: product09.ageSuitability,
      at6: productSuitableForAgeMonths(product09.ageSuitability, 6),
      at12: productSuitableForAgeMonths(product09.ageSuitability, 12),
    }
  : null;

const unknownInExactAge = {};
for (const months of [0, 3, 6, 9, 12, 18, 24]) {
  const page = filterSortPaginate(all, { ageMonths: months, pageSize: 200 });
  unknownInExactAge[months] = page.items
    .filter((p) => p.ageSuitability.kind === "unspecified")
    .map((p) => p.name);
}

const afterSample = beforeSample.map((b) => {
  const p = getCmsProductById(b.id);
  return {
    id: b.id,
    nameUnchanged: p?.name === b.name,
    priceUnchanged: (p?.pricing?.price ?? null) === b.price,
    skuUnchanged: p?.sku === b.sku,
    descriptionLenUnchanged: (p?.description || "").length === b.descriptionLen,
    ageFields: {
      ageMinMonths: p?.ageMinMonths ?? null,
      ageMaxMonths: p?.ageMaxMonths ?? null,
      ageReviewed: Boolean(p?.ageReviewed),
    },
  };
});

console.log(
  JSON.stringify(
    {
      mapped: mapped.length,
      unclassified: unknown.length,
      ambiguityCheck,
      unknownInExactAge,
      browseAllTotal: filterSortPaginate(all, { pageSize: 200 }).total,
      savePublish,
      migrationRetentionSample: afterSample,
    },
    null,
    2,
  ),
);
