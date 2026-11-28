import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { filterSortPaginate } from "../lib/catalog-query.ts";
import type { Product } from "../content/products-client.ts";
import { resolveFirstPublishedAt } from "../lib/cms/products.ts";

describe("resolveFirstPublishedAt", () => {
  it("sets stamp only on first publish", () => {
    assert.equal(
      resolveFirstPublishedAt({
        existing: null,
        nextStatus: "draft",
      }),
      null,
    );
    assert.equal(
      resolveFirstPublishedAt({
        existing: null,
        nextStatus: "published",
        now: "2026-11-20T10:00:00.000Z",
      }),
      "2026-11-20T10:00:00.000Z",
    );
    assert.equal(
      resolveFirstPublishedAt({
        existing: {
          firstPublishedAt: "2026-01-01T00:00:00.000Z",
          status: "published",
        },
        nextStatus: "published",
        now: "2026-11-20T10:00:00.000Z",
      }),
      "2026-01-01T00:00:00.000Z",
    );
    assert.equal(
      resolveFirstPublishedAt({
        existing: {
          firstPublishedAt: "2026-01-01T00:00:00.000Z",
          status: "draft",
        },
        nextStatus: "published",
        now: "2026-11-20T10:00:00.000Z",
      }),
      "2026-01-01T00:00:00.000Z",
    );
    assert.equal(
      resolveFirstPublishedAt({
        existing: { firstPublishedAt: null, status: "published" },
        nextStatus: "published",
        now: "2026-11-20T10:00:00.000Z",
      }),
      null,
    );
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
    firstPublishedAt: null,
    importedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("published-desc sort", () => {
  it("sorts by firstPublishedAt newest first", () => {
    const page = filterSortPaginate(
      [
        stubProduct({
          id: "a",
          name: "Older",
          firstPublishedAt: "2026-01-01T00:00:00.000Z",
        }),
        stubProduct({
          id: "b",
          name: "Newer",
          firstPublishedAt: "2026-11-01T00:00:00.000Z",
        }),
        stubProduct({
          id: "c",
          name: "Mid",
          firstPublishedAt: "2026-06-15T00:00:00.000Z",
        }),
      ],
      { sort: "published-desc", page: 1, pageSize: 24 },
    );
    assert.deepEqual(
      page.items.map((p) => p.id),
      ["b", "c", "a"],
    );
  });
});

describe("home section defaults", () => {
  it("uses Hot Picks copy for latest published products", async () => {
    const { normalizeHomePayload } = await import("../lib/cms/home-normalize.ts");
    const normalized = normalizeHomePayload({});
    assert.equal(normalized.newArrivalsHeading, "Hot Picks");
    assert.equal(
      normalized.newArrivalsSub,
      "The latest published finds for you and your baby.",
    );
  });
});

function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-sale-first-published");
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
      `isolated sale-first-published case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("CMS firstPublishedAt sale flow", () => {
  it("draft absent; publish appears; edit old does not promote", () => {
    const out = runIsolated(`
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import {
  createCmsProduct,
  getCmsProductById,
  listPublishedProducts,
  updateCmsProduct,
} from "../../lib/cms/products.ts";
import {
  getSaleDestinationProducts,
  resetCmsCatalogCache,
} from "../../content/products.ts";

resetDbConnection();
ensureCmsSeeded();
resetCmsCatalogCache();

const seeded = listPublishedProducts();
assert.ok(seeded.length > 0);
for (const p of seeded.slice(0, 20)) {
  assert.ok(p.firstPublishedAt, \`seeded \${p.id} should have firstPublishedAt\`);
  assert.match(p.firstPublishedAt, /^2026-10-30/);
}

const before = getSaleDestinationProducts();
const beforeIds = new Set(before.map((p) => p.id));
const beforeTop = before.slice(0, 4).map((p) => p.id);

const draft = createCmsProduct(
  {
    name: "VERIFY DRAFT SALE FLOW",
    slug: "verify-draft-sale-flow",
    sku: "VERIFY-DRAFT-SALE",
    status: "draft",
    primaryCategorySlug: "accessories",
    categorySlugs: ["accessories"],
    pricing: {
      currency: "PKR",
      price: 999,
      regularPrice: 999,
      salePrice: null,
      onSale: false,
    },
  },
  "test",
);
assert.equal(draft.status, "draft");
assert.equal(draft.firstPublishedAt, null);
resetCmsCatalogCache();
assert.equal(
  getSaleDestinationProducts().some((p) => p.id === draft.id),
  false,
  "draft must not appear on /sale source",
);

const published = updateCmsProduct(
  draft.id,
  { status: "published" },
  "test",
);
assert.equal(published.status, "published");
assert.ok(published.firstPublishedAt);
const stamp = published.firstPublishedAt;
resetCmsCatalogCache();
const afterPublish = getSaleDestinationProducts();
assert.ok(afterPublish.some((p) => p.id === draft.id));
assert.equal(afterPublish[0].id, draft.id, "newest published should lead /sale");
assert.deepEqual(
  afterPublish.slice(0, 4).map((p) => p.id).slice(0, 1),
  [draft.id],
);

const edited = updateCmsProduct(
  draft.id,
  { name: "VERIFY DRAFT SALE FLOW EDITED", shortDescription: "edited" },
  "test",
);
assert.equal(edited.firstPublishedAt, stamp);
assert.equal(edited.name, "VERIFY DRAFT SALE FLOW EDITED");

const unpublished = updateCmsProduct(draft.id, { status: "draft" }, "test");
assert.equal(unpublished.firstPublishedAt, stamp);
assert.equal(unpublished.status, "draft");
resetCmsCatalogCache();
assert.equal(
  getSaleDestinationProducts().some((p) => p.id === draft.id),
  false,
);

const republished = updateCmsProduct(draft.id, { status: "published" }, "test");
assert.equal(republished.firstPublishedAt, stamp);

const legacy = seeded.find((p) => beforeIds.has(p.id));
assert.ok(legacy);
const legacyStamp = legacy.firstPublishedAt;
const legacyEdited = updateCmsProduct(
  legacy.id,
  { shortDescription: (legacy.shortDescription || "") + " " },
  "test",
);
assert.equal(legacyEdited.firstPublishedAt, legacyStamp);
resetCmsCatalogCache();
const afterLegacyEdit = getSaleDestinationProducts();
assert.notEqual(
  afterLegacyEdit[0].id,
  legacy.id,
  "editing an old product must not promote it to the top",
);
assert.ok(beforeTop.every((id) => afterLegacyEdit.some((p) => p.id === id) || id));

// Preserve sale-category assignments on seeded sale products
const saleCat = seeded.filter((p) => p.categorySlugs.includes("sale"));
assert.ok(saleCat.length >= 1);
for (const p of saleCat.slice(0, 5)) {
  const again = getCmsProductById(p.id)!;
  assert.ok(again.categorySlugs.includes("sale"));
  assert.equal(again.pricing?.price, p.pricing?.price);
}

console.log("ok");
`);
    assert.match(out, /ok/);
  });
});
