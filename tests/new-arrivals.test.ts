import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import {
  normalizeStoreDateString,
  storeTodayDateString,
} from "../lib/store-time.ts";
import { filterSortPaginate } from "../lib/catalog-query.ts";
import type { Product } from "../content/products-client.ts";

describe("store time", () => {
  it("formats today as YYYY-MM-DD in Asia/Karachi", () => {
    const s = storeTodayDateString(new Date("2026-03-20T22:30:00Z"));
    assert.match(s, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(s, "2026-03-21");
  });

  it("normalizes date strings", () => {
    assert.equal(normalizeStoreDateString("2026-11-20"), "2026-11-20");
    assert.equal(
      normalizeStoreDateString("2026-11-20T00:00:00Z"),
      "2026-11-20",
    );
    assert.equal(normalizeStoreDateString(""), null);
    assert.equal(normalizeStoreDateString("nope"), null);
  });
});

function stubProduct(
  partial: Partial<Product> & Pick<Product, "id" | "name">,
): Product {
  return {
    slug: partial.id,
    categorySlug: "feeding-bottles",
    categorySlugs: ["feeding-bottles"],
    image: "",
    imageAlt: "",
    images: [],
    shortDescription: "",
    description: "",
    ageSuitability: { kind: "unspecified" },
    featured: false,
    available: true,
    sku: null,
    sourceUrl: "",
    pricing: {
      currency: "PKR",
      price: 1000,
      regularPrice: 1000,
      salePrice: null,
      onSale: false,
    },
    attributes: [],
    stockStatus: "instock",
    sizeVariations: [],
    isNewArrival: false,
    arrivalDate: null,
    importedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("home section merge", () => {
  it("inserts newArrivals into older homepage section lists", async () => {
    const { mergeHomeSections, normalizeHomePayload } = await import(
      "../lib/cms/home-normalize.ts"
    );
    const merged = mergeHomeSections([
      { key: "hero", visible: true, order: 1 },
      { key: "benefits", visible: true, order: 2 },
      { key: "categories", visible: true, order: 3 },
      { key: "featured", visible: true, order: 4 },
      { key: "promo", visible: true, order: 5 },
      { key: "newsletter", visible: true, order: 6 },
    ]);
    const na = merged.find((s) => s.key === "newArrivals");
    assert.ok(na);
    assert.equal(na.visible, true);
    assert.ok(na.order > 3 && na.order < 4);
    const normalized = normalizeHomePayload({
      sections: merged,
    });
    assert.equal(normalized.newArrivalsHeading, "Hot Picks");
    assert.equal(
      normalized.newArrivalsSub,
      "The latest published finds for you and your baby.",
    );
  });
});

describe("new arrivals sorting", () => {
  it("sorts by arrivalDate newest first", () => {
    const items = [
      stubProduct({
        id: "a",
        name: "Older",
        isNewArrival: true,
        arrivalDate: "2026-01-01",
      }),
      stubProduct({
        id: "b",
        name: "Newer",
        isNewArrival: true,
        arrivalDate: "2026-11-01",
      }),
      stubProduct({
        id: "c",
        name: "Mid",
        isNewArrival: true,
        arrivalDate: "2026-06-15",
      }),
    ];
    const page = filterSortPaginate(items, {
      sort: "arrival-desc",
      page: 1,
      pageSize: 24,
    });
    assert.deepEqual(
      page.items.map((p) => p.id),
      ["b", "c", "a"],
    );
  });
});

function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-new-arrivals");
  fs.mkdirSync(casesDir, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
  const file = path.join(casesDir, `case-${process.pid}-${Date.now()}.mts`);
  fs.writeFileSync(
    file,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.CMS_BOOTSTRAP = "1";
process.env.NODE_ENV = "test";
${scriptBody}
`,
  );
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: root,
  });
  const cleanup = () => {
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
    try {
      fs.rmSync(dataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };
  if (result.status !== 0) {
    cleanup();
    throw new Error(
      `isolated new-arrivals case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("CMS new arrival flag", () => {
  it("defaults false for sale products and preserves arrivalDate across toggles", () => {
    const out = runIsolated(`
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import {
  listPublishedProducts,
  updateCmsProduct,
  getCmsProductById,
} from "../../lib/cms/products.ts";
import {
  getNewArrivalProducts,
  resetCmsCatalogCache,
} from "../../content/products.ts";

resetDbConnection();
ensureCmsSeeded();
resetCmsCatalogCache();

const sale = listPublishedProducts().filter((p) =>
  p.categorySlugs.includes("sale"),
);
assert.ok(sale.length >= 1, "expected seeded sale products");
for (const p of sale.slice(0, 10)) {
  assert.equal(p.isNewArrival, false);
}
assert.equal(getNewArrivalProducts().length, 0);

const target = sale[0];
updateCmsProduct(
  target.id,
  { isNewArrival: true, arrivalDate: "2026-11-18" },
  "test",
);
resetCmsCatalogCache();
let listed = getNewArrivalProducts();
assert.equal(listed.length, 1);
assert.equal(listed[0].id, target.id);
assert.equal(listed[0].arrivalDate, "2026-11-18");

updateCmsProduct(target.id, { isNewArrival: false }, "test");
const afterOff = getCmsProductById(target.id);
assert.equal(afterOff.isNewArrival, false);
assert.equal(afterOff.arrivalDate, "2026-11-18");
resetCmsCatalogCache();
assert.equal(getNewArrivalProducts().length, 0);

updateCmsProduct(target.id, { isNewArrival: true }, "test");
const afterOn = getCmsProductById(target.id);
assert.equal(afterOn.isNewArrival, true);
assert.equal(afterOn.arrivalDate, "2026-11-18");
resetCmsCatalogCache();
listed = getNewArrivalProducts();
assert.equal(listed.length, 1);
console.log("ok");
`);
    assert.match(out, /ok/);
  });
});
