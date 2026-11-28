import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

/**
 * Overview aggregation + colour persistence. Mutating cases use isolated DATA_DIR.
 */
function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-options-overview");
  fs.mkdirSync(casesDir, { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
  const file = path.join(casesDir, `case-${process.pid}-${Date.now()}.mts`);
  fs.writeFileSync(file, scriptBody);
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: path.resolve(dataDir),
      CMS_BOOTSTRAP: "0",
      NODE_ENV: "test",
      NEXT_PHASE: "",
    },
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
      `isolated overview case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("product options overview (isolated)", () => {
  it("aggregates capacity, size, flow, colour and keeps colour disabled by default", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import {
  createCmsProduct,
  getCmsProductById,
  updateCmsProduct,
} from "../../lib/cms/products.ts";
import { buildProductOptionsOverview } from "../../lib/cms/product-options-overview.ts";
import { productShowsColourVariations } from "../../lib/commerce/linked-options.ts";

resetDbConnection();
getDb();

const small = createCmsProduct(
  {
    name: "Fixture Bottle 150ml",
    slug: "fixture-bottle-150",
    sku: "FIX-CAP-150",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 900, regularPrice: 900, salePrice: null, onSale: false },
  },
  "test-actor",
);
const large = createCmsProduct(
  {
    name: "Fixture Bottle 240ml Pink",
    slug: "fixture-bottle-240-pink",
    sku: "FIX-CAP-240-P",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1100, regularPrice: 1100, salePrice: null, onSale: false },
    sizeVariations: [
      {
        id: "sv_test_0_3m",
        sku: "FIX-CAP-240-P-03",
        sizeLabel: "0-3M",
        price: 1100,
        stockQuantity: 4,
        enabled: true,
      },
    ],
    attributes: [
      {
        name: "Material",
        taxonomy: "pa_material",
        hasVariations: false,
        terms: ["PP"],
      },
    ],
  },
  "test-actor",
);
const blue = createCmsProduct(
  {
    name: "Fixture Bottle 240ml Blue",
    slug: "fixture-bottle-240-blue",
    sku: "FIX-CAP-240-B",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1100, regularPrice: 1100, salePrice: null, onSale: false },
  },
  "test-actor",
);

updateCmsProduct(
  large.id,
  {
    linkedOptionGroups: [
      {
        axis: "capacity",
        label: "Capacity",
        options: [
          { label: "150 ml", slug: "fixture-bottle-150" },
          { label: "240 ml", slug: "fixture-bottle-240-pink" },
        ],
      },
      {
        axis: "flow",
        label: "Teat Flow",
        options: [
          { label: "Slow", slug: "fixture-bottle-150" },
          { label: "Medium", slug: "fixture-bottle-240-pink" },
        ],
      },
      {
        axis: "colour",
        label: "Colour",
        options: [
          {
            id: "co_pink",
            label: "Pink",
            slug: "fixture-bottle-240-pink",
            hex: "#f472b6",
            enabled: true,
          },
          {
            id: "co_blue",
            label: "Blue",
            slug: "fixture-bottle-240-blue",
            hex: "#3b82f6",
            enabled: false,
          },
        ],
      },
    ],
    colourVariationsEnabled: false,
  },
  "test-actor",
);

const reloaded = getCmsProductById(large.id);
assert.ok(reloaded);
assert.equal(reloaded.colourVariationsEnabled, false);
assert.equal(productShowsColourVariations(reloaded), false);

const groups = buildProductOptionsOverview([small, reloaded!, blue]);
const byKey = Object.fromEntries(groups.map((g) => [g.key, g]));

assert.ok(byKey.capacity, "capacity group present");
assert.ok(byKey.flow, "flow group present");
assert.ok(byKey.size, "size group present");
assert.ok(byKey.colour, "colour group present");
assert.equal(byKey.capacity.kind, "linked_product");
assert.equal(byKey.size.kind, "sellable_sku");
assert.ok(
  groups.some((g) => g.kind === "specification" && g.name === "Material"),
  "spec attribute distinguishable",
);

const colourVals = byKey.colour.values;
assert.ok(colourVals.some((v) => v.label === "Blue" && v.enabled === false));
assert.ok(colourVals.some((v) => v.label === "Pink" && v.hex === "#f472b6"));

const colourRow = byKey.colour.products.find((p) => p.id === large.id);
assert.ok(colourRow);
assert.equal(colourRow.colourVariationsEnabled, false);
assert.ok(colourRow.manageHref.includes("#colour-variations"));
assert.ok(byKey.capacity.products[0].manageHref.includes("#linked-options"));
assert.ok(byKey.size.products[0].manageHref.includes("#size-variations"));

console.log("overview-ok");
`);
  });
});

describe("product options overview (live catalog read-only)", () => {
  it("surfaces real linked capacity/flow products when DATA_DIR points at live data", () => {
    const root = process.cwd();
    // Live data lives beside the app (pink-baby-data) — read only.
    const liveData = path.resolve(root, "..", "pink-baby-data");
    if (!fs.existsSync(liveData)) {
      // Skip gracefully when live catalog is not present.
      return;
    }
    const file = path.join(root, "tests", ".tmp-options-overview", `live-${Date.now()}.mts`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { listCmsProducts } from "../../lib/cms/products.ts";
import { buildProductOptionsOverview } from "../../lib/cms/product-options-overview.ts";

resetDbConnection();
getDb();
const products = listCmsProducts({ includeArchived: true });
const withLinked = products.filter((p) => (p.linkedOptionGroups || []).length > 0);
assert.ok(withLinked.length > 0, "expected live linkedOptionGroups");
const overview = buildProductOptionsOverview(products);
assert.ok(overview.some((g) => g.key === "capacity" || g.key === "flow"));
const sample = overview.find((g) => g.key === "capacity" || g.key === "flow");
assert.ok(sample && sample.productCount > 0);
assert.ok(sample.values.length > 0);
console.log(JSON.stringify({
  groups: overview.map((g) => ({ key: g.key, kind: g.kind, productCount: g.productCount, values: g.values.length })),
  sampleProduct: sample.products[0]?.name,
  sampleSku: sample.products[0]?.sku,
  sampleSummary: sample.products[0]?.valuesSummary,
}));
`,
    );
    const result = spawnSync(process.execPath, ["--import", "tsx", file], {
      encoding: "utf8",
      cwd: root,
      env: {
        ...process.env,
        DATA_DIR: liveData,
        CMS_BOOTSTRAP: "0",
        NODE_ENV: "test",
        NEXT_PHASE: "",
      },
    });
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
    if (result.status !== 0) {
      throw new Error(
        `live overview read failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
      );
    }
    assert.match(result.stdout, /sampleProduct/);
  });
});
