/**
 * Creates (or refreshes) an isolated CMS fixture product for size-variation UI checks.
 * Does not modify other catalog products.
 */
import { createCmsProduct, getCmsProductBySlug, updateCmsProduct } from "../lib/cms/products.ts";
import { resetDbConnection, getDb } from "../lib/db.ts";
import { ensureCmsReady } from "../lib/cms/runtime.ts";

resetDbConnection();
ensureCmsReady();
getDb();

const slug = "fixture-size-verify-ui";
const payload = {
  name: "FIXTURE Size Verify Onesie (do not sell)",
  slug,
  sku: "FIX-UI-BASE",
  status: "published",
  available: true,
  featured: false,
  categorySlugs: ["accessories"],
  primaryCategorySlug: "accessories",
  shortDescription: "Isolated verification fixture — not a real catalog item.",
  description: "Isolated verification fixture for size variation UI checks.",
  pricing: {
    currency: "PKR",
    price: 999,
    regularPrice: 999,
    salePrice: null,
    onSale: false,
  },
  image: "/images/products/placeholder.jpg",
  imageAlt: "Fixture product",
  images: [{ src: "/images/products/placeholder.jpg", alt: "Fixture product" }],
  sizeVariations: [
    {
      id: "sv_fix_ui_03",
      sizeLabel: "0-3M",
      sku: "FIX-UI-03",
      price: 899,
      stockQuantity: 4,
      enabled: true,
    },
    {
      id: "sv_fix_ui_36",
      sizeLabel: "3-6M",
      sku: "FIX-UI-36",
      price: 999,
      stockQuantity: 2,
      enabled: true,
    },
    {
      id: "sv_fix_ui_69",
      sizeLabel: "6-9M",
      sku: "FIX-UI-69",
      price: 1099,
      stockQuantity: 0,
      enabled: true,
    },
  ],
};

const existing = getCmsProductBySlug(slug, { includeDraft: true });
if (existing) {
  updateCmsProduct(existing.id, payload, "fixture-script", {
    expectedStockVersion: existing.stockVersion,
  });
  console.log(JSON.stringify({ ok: true, action: "updated", id: existing.id, slug }));
} else {
  const created = createCmsProduct(payload, "fixture-script");
  console.log(JSON.stringify({ ok: true, action: "created", id: created.id, slug }));
}
