import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";
import { findRichtext } from "@/lib/cms/page-sections";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { getPageContent } from "@/lib/cms/site-content";
import { getConfiguredShippingPkr } from "@/lib/commerce/settings";
import { getAllProducts } from "@/content/products";
import type { CartRecCatalogProduct } from "@/lib/commerce/cart-recommendations";
import { applyCartRecFixture } from "@/lib/commerce/cart-rec-fixture";

export const metadata: Metadata = {
  title: "Cart",
};

type PageProps = {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

function toRecCatalog(
  p: ReturnType<typeof getAllProducts>[number],
): CartRecCatalogProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    image: p.image,
    imageAlt: p.imageAlt,
    available: p.available,
    sku: p.sku,
    pricing: p.pricing,
    sizeVariations: p.sizeVariations || [],
    linkedOptionGroups: p.linkedOptionGroups || [],
    categorySlugs: p.categorySlugs || [],
    ageSuitability: p.ageSuitability,
    stockQuantity: p.stockQuantity ?? null,
    attributes: p.attributes || [],
    upsellProductIds: p.upsellProductIds || [],
    crossSellProductIds: p.crossSellProductIds || [],
  };
}

function paramFlag(
  value: string | string[] | undefined,
): boolean {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "1" || raw === "true";
}

export default async function CartPage({ searchParams }: PageProps) {
  const params = (await searchParams) || {};
  const preview = await resolveCmsPreview(params.preview);
  const cms = getPageContent("cart", { preview });
  const states = getPageContent("empty-states", { preview });
  const empty =
    findRichtext(cms, "cart-empty") ?? findRichtext(states, "cart-empty");
  const shippingPkr = getConfiguredShippingPkr();

  let recommendationCatalog: CartRecCatalogProduct[] =
    getAllProducts().map(toRecCatalog);

  // Isolated fixture overlay — does not write CMS. Local verification only.
  const useFixture = paramFlag(params.recFixture);
  if (useFixture) {
    recommendationCatalog = applyCartRecFixture(recommendationCatalog);
  }

  return (
    <div className="pb-container py-8 md:py-10">
      {useFixture ? (
        <p className="pb-cart-shell mb-4 text-sm text-amber-800" role="status">
          Showing isolated recommendation fixture (`recFixture=1`). Real CMS
          mappings are unchanged.
        </p>
      ) : null}
      <CartView
        title={empty?.heading || undefined}
        description={empty?.body || undefined}
        shippingPkr={shippingPkr}
        shippingConfigured={shippingPkr != null}
        recommendationCatalog={recommendationCatalog}
      />
    </div>
  );
}
