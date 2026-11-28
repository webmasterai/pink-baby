import { NextResponse } from "next/server";
import {
  productNeedsAgeClassification,
  resolveProductAgeSuitability,
} from "@/lib/baby-age";
import { withAdminApi } from "@/lib/cms/admin-api";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import {
  describeProductDiscountStatus,
  describeVariationDiscountStatus,
} from "@/lib/cms/product-discount-status";
import { createCmsProduct, listCmsProducts } from "@/lib/cms/products";
import { productCountForCategory, listCmsCategories } from "@/lib/cms/categories";

export async function GET(req: Request) {
  return withAdminApi(
    req,
    "products",
    async () => {
      const url = new URL(req.url);
      const q = url.searchParams.get("q") || undefined;
      const status = url.searchParams.get("status") || undefined;
      const needsAgeOnly = url.searchParams.get("needsAge") === "1";
      const products = listCmsProducts({
        includeArchived: url.searchParams.get("archived") === "1",
        q,
        status: status || undefined,
      });
      const discountRules = getDiscountRulesPayload({ preview: true }).rules;

      const mapped = products.map((p) => {
        const ageSuitability = resolveProductAgeSuitability({
          name: p.name,
          shortDescription: p.shortDescription,
          description: p.description,
          ageAllAges: p.ageAllAges,
          ageMinMonths: p.ageMinMonths,
          ageMaxMonths: p.ageMaxMonths,
          ageReviewed: p.ageReviewed,
        });
        const discount = describeProductDiscountStatus(p, discountRules);
        return {
          id: p.id,
          slug: p.slug,
          sku: p.sku,
          name: p.name,
          status: p.status,
          available: p.available,
          featured: p.featured,
          primaryCategorySlug: p.primaryCategorySlug,
          price: discount.effectivePrice ?? p.pricing?.price ?? null,
          regularPrice: discount.regularPrice ?? p.pricing?.regularPrice ?? null,
          salePrice: p.pricing?.salePrice ?? null,
          onSale: Boolean(p.pricing?.onSale) || discount.kind === "rule",
          stockStatus: p.stockStatus || null,
          image: p.image,
          imageAlt: p.imageAlt,
          updatedAt: p.updatedAt,
          stockVersion: p.stockVersion,
          stockQuantity: p.stockQuantity,
          discount,
          sizeVariations: (p.sizeVariations || []).map((v) => {
            const vDiscount = describeVariationDiscountStatus(
              p,
              v.id,
              discountRules,
            );
            return {
              id: v.id,
              sizeLabel: v.sizeLabel,
              sku: v.sku,
              price: vDiscount?.effectivePrice ?? v.price,
              compareAtPrice: v.compareAtPrice ?? null,
              stockQuantity: v.stockQuantity,
              enabled: v.enabled,
              discount: vDiscount,
            };
          }),
          needsAgeClassification: productNeedsAgeClassification(ageSuitability),
          ageSuitabilityKind: ageSuitability.kind,
        };
      });

      return NextResponse.json({
        products: needsAgeOnly
          ? mapped.filter((p) => p.needsAgeClassification)
          : mapped,
        categories: listCmsCategories().map((c) => ({
          slug: c.slug,
          name: c.displayName,
          count: productCountForCategory(c.slug),
        })),
      });
    },
    { csrf: false },
  );
}

export async function POST(req: Request) {
  return withAdminApi(req, "products", async (user) => {
    const body = await req.json();
    if (!body?.name || !body?.slug) {
      return NextResponse.json({ error: "name and slug required" }, { status: 400 });
    }
    const product = createCmsProduct(body, user.id);
    return NextResponse.json({ product });
  });
}
