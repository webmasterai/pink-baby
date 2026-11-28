import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

/**
 * Colour variation CMS persistence mutates SQLite. Run in an isolated
 * DATA_DIR so the real catalog is never activated or modified.
 */
function runIsolated(scriptBody: string) {
  const root = process.cwd();
  const casesDir = path.join(root, "tests", ".tmp-colour");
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
      `isolated colour case failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
  cleanup();
  return result.stdout;
}

describe("colour variations CMS (isolated)", () => {
  it("save → reload retains colour options with toggle OFF", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import {
  createCmsProduct,
  getCmsProductById,
  toStorefrontProduct,
  updateCmsProduct,
} from "../../lib/cms/products.ts";
import { productShowsColourVariations } from "../../lib/commerce/linked-options.ts";

resetDbConnection();
getDb();

const pink = createCmsProduct(
  {
    name: "Fixture Bottle Pink",
    slug: "fixture-bottle-pink",
    sku: "FIX-CLR-PINK",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1000, regularPrice: 1000, salePrice: null, onSale: false },
  },
  "test-actor",
);
const blue = createCmsProduct(
  {
    name: "Fixture Bottle Blue",
    slug: "fixture-bottle-blue",
    sku: "FIX-CLR-BLUE",
    status: "published",
    available: true,
    pricing: { currency: "PKR", price: 1000, regularPrice: 1000, salePrice: null, onSale: false },
  },
  "test-actor",
);

assert.equal(pink.colourVariationsEnabled, false);
assert.deepEqual(pink.linkedOptionGroups, []);

const saved = updateCmsProduct(
  pink.id,
  {
    colourVariationsEnabled: false,
    linkedOptionGroups: [
      {
        axis: "colour",
        label: "Colour",
        options: [
          {
            id: "co_fixture_pink",
            label: "Soft pink",
            slug: pink.slug,
            hex: "#f4a7b9",
            image: "/media/fixture-pink.webp",
            imageAlt: "Pink",
            gallery: [{ src: "/media/fixture-pink-2.webp", alt: "Side" }],
            enabled: true,
          },
          {
            id: "co_fixture_blue",
            label: "Sky blue",
            slug: blue.slug,
            hex: "#7ec8e3",
            enabled: true,
          },
        ],
      },
    ],
    sizeVariations: [
      {
        id: "sv_fixture_s",
        sku: "FIX-CLR-PINK-S",
        sizeLabel: "S",
        price: 1000,
        stockQuantity: 3,
        enabled: true,
      },
    ],
  },
  "test-actor",
);

assert.equal(saved.colourVariationsEnabled, false);
const colour = saved.linkedOptionGroups.find((g) => g.axis === "colour");
assert.ok(colour);
assert.equal(colour!.options.length, 2);
assert.equal(colour!.options[0]!.id, "co_fixture_pink");
assert.equal(colour!.options[0]!.hex, "#f4a7b9");
assert.equal(colour!.options[0]!.image, "/media/fixture-pink.webp");
assert.equal(saved.sizeVariations.length, 1);
assert.equal(saved.sizeVariations[0]!.stockQuantity, 3);

const reloaded = getCmsProductById(pink.id)!;
assert.equal(reloaded.colourVariationsEnabled, false);
assert.equal(
  reloaded.linkedOptionGroups.find((g) => g.axis === "colour")?.options[0]?.id,
  "co_fixture_pink",
);
assert.equal(
  reloaded.linkedOptionGroups.find((g) => g.axis === "colour")?.options[1]?.slug,
  blue.slug,
);

const storefront = toStorefrontProduct(reloaded);
assert.equal(storefront.colourVariationsEnabled, false);
assert.equal(
  productShowsColourVariations(storefront),
  false,
  "disabled colour data must not activate storefront colour selector",
);

// Enabling still requires the explicit flag — options alone are not enough.
const enabled = updateCmsProduct(
  pink.id,
  { colourVariationsEnabled: true },
  "test-actor",
);
assert.equal(enabled.colourVariationsEnabled, true);
assert.equal(productShowsColourVariations(toStorefrontProduct(enabled)), true);
// Turn back off so fixtures never leave an "activated" expectation.
updateCmsProduct(pink.id, { colourVariationsEnabled: false }, "test-actor");

console.log("OK colour-save-reload");
`);
  });

  it("defaults missing colourVariationsEnabled to false on existing-shaped payloads", () => {
    runIsolated(`
import assert from "node:assert/strict";
import { getDb, resetDbConnection } from "../../lib/db.ts";
import { createCmsProduct, getCmsProductById } from "../../lib/cms/products.ts";

resetDbConnection();
getDb();
const p = createCmsProduct(
  {
    name: "Fixture No Colour Flag",
    slug: "fixture-no-colour-flag",
    sku: "FIX-CLR-NONE",
    status: "draft",
  },
  "test-actor",
);
assert.equal(p.colourVariationsEnabled, false);
assert.equal(getCmsProductById(p.id)!.colourVariationsEnabled, false);
console.log("OK colour-default-off");
`);
  });
});
