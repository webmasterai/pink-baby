/**
 * Runtime diagnosis: DATA_DIR, persisted relations, storefront exposure.
 * Does not print secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { getDataRoot, getDbPath } from "../lib/paths";
import { ensureCmsReady } from "../lib/cms/runtime";
import { getCmsProductById, getCmsProductBySlug, listPublishedProducts } from "../lib/cms/products";
import { getAllProducts, getProductBySlug, resetCmsCatalogCache } from "../content/products";
import { resolvePdpRecommendations } from "../lib/commerce/product-recommendations";
import {
  resolveCrossSellsForCart,
  resolveUpsellsForLine,
  type CartRecCatalogProduct,
} from "../lib/commerce/cart-recommendations";

ensureCmsReady();
resetCmsCatalogCache();

const root = getDataRoot();
const dbPath = getDbPath();
const envDataDir = process.env.DATA_DIR || null;

function rel(p: (ReturnType<typeof getCmsProductById>)) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    status: p.status,
    available: p.available,
    upsellProductIds: p.upsellProductIds || [],
    crossSellProductIds: p.crossSellProductIds || [],
    relatedProductIds: p.relatedProductIds || [],
  };
}

const targets = [
  "baby-friut-feeder",
  "baby-fruit-feeder-l",
  "baby-fruit-feeder-m",
  "pp-standard-neck-bottle-sn-101",
  "ultra-wide-neck-glass-feeding-bottle-wn-121-copy",
];

const bySlug = Object.fromEntries(
  targets.map((slug) => {
    const cms = getCmsProductBySlug(slug);
    const store = getProductBySlug(slug);
    return [
      slug,
      {
        cms: rel(cms),
        storefront: store
          ? {
              id: store.id,
              upsellProductIds: store.upsellProductIds || [],
              crossSellProductIds: store.crossSellProductIds || [],
              relatedProductIds: store.relatedProductIds || [],
            }
          : null,
      },
    ];
  }),
);

const withAny = listPublishedProducts()
  .filter(
    (p) =>
      (p.upsellProductIds || []).length > 0 ||
      (p.crossSellProductIds || []).length > 0,
  )
  .map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    up: p.upsellProductIds,
    cross: p.crossSellProductIds,
  }));

const ff = getProductBySlug("baby-friut-feeder");
const catalog = getAllProducts();
const pdpFf = ff ? resolvePdpRecommendations(ff, catalog) : null;
const sn = getProductBySlug("pp-standard-neck-bottle-sn-101");
const pdpSn = sn ? resolvePdpRecommendations(sn, catalog) : null;

const byId = new Map<string, CartRecCatalogProduct>(
  catalog.map((p) => [
    p.id,
    {
      ...p,
      upsellProductIds: p.upsellProductIds || [],
      crossSellProductIds: p.crossSellProductIds || [],
    },
  ]),
);

let cartProbe = null;
if (sn) {
  const line = {
    productId: sn.id,
    product: byId.get(sn.id)!,
    buyerBabyAge: { kind: "months" as const, months: 2 },
  };
  cartProbe = {
    upsell: resolveUpsellsForLine(line, byId, new Set([sn.id])).map(
      (o) => o.product.id,
    ),
    cross: resolveCrossSellsForCart([line], byId, 4).map((o) => o.product.id),
  };
}

console.log(
  JSON.stringify(
    {
      cwd: process.cwd(),
      envDATA_DIR_set: Boolean(envDataDir),
      dataRootBasename: path.basename(root),
      dataRootParent: path.basename(path.dirname(root)),
      dbExists: fs.existsSync(dbPath),
      dbBasename: path.basename(dbPath),
      dbDir: path.basename(path.dirname(dbPath)),
      dbBytes: fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0,
      published: listPublishedProducts().length,
      withMappings: withAny.length,
      mappedProducts: withAny,
      bySlug,
      pdpFf: pdpFf
        ? {
            upsell: pdpFf.upsell.map((p) => ({ id: p.id, name: p.name })),
            cross: pdpFf.crossSell.map((p) => ({ id: p.id, name: p.name })),
            related: pdpFf.related.map((p) => ({ id: p.id, name: p.name })),
          }
        : null,
      pdpSn: pdpSn
        ? {
            upsell: pdpSn.upsell.map((p) => ({ id: p.id, name: p.name })),
            cross: pdpSn.crossSell.map((p) => ({ id: p.id, name: p.name })),
            related: pdpSn.related.map((p) => ({ id: p.id, name: p.name })),
          }
        : null,
      cartProbe,
    },
    null,
    2,
  ),
);
