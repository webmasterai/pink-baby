import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductActions } from "@/components/product/ProductActions";
import { ProductDetailsTabs } from "@/components/product/ProductDetailsTabs";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductAttributeTiles } from "@/components/product/ProductAttributeTiles";
import { PdpRecommendations } from "@/components/product/PdpRecommendations";
import { PdpUpsellOffer } from "@/components/product/PdpUpsellOffer";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { resolveEffectiveProductPricing } from "@/lib/commerce/effective-pricing";
import { productHasLinkedOptions } from "@/lib/commerce/linked-options";
import { resolveCmsPreview } from "@/lib/cms/preview";
import {
  ProductSidebar,
  ProductSidebarDrawer,
} from "@/components/product/ProductSidebar";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { formatPkr, getAllCatalogProducts } from "@/content/catalog";
import { getCategoryBySlug } from "@/content/categories";
import { getAllProducts, getProductBySlug } from "@/content/products";
import { getCategoryNavData } from "@/lib/category-nav-data";
import { resolvePdpRecommendations } from "@/lib/commerce/product-recommendations";
import {
  displaySku,
  parseProductDescription,
  resolveProductHighlightFacts,
} from "@/lib/product-content";
import { buildPublicProductUrl } from "@/lib/site-url";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllCatalogProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Product" };
  return {
    title: product.name,
    description: product.shortDescription || product.description.slice(0, 160),
    alternates: { canonical: `/product/${product.slug}` },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const category = getCategoryBySlug(product.categorySlug);
  const nav = getCategoryNavData();
  const preview = await resolveCmsPreview();
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const effective = resolveEffectiveProductPricing(product, {
    rules: discountRules,
    productId: product.id,
  });
  const priceLabel = formatPkr(effective.price);
  const regularLabel =
    effective.onSale && effective.regularPrice != null
      ? formatPkr(effective.regularPrice)
      : null;
  const saleBadge = effective.onSale
    ? effective.badgeLabel?.trim() || "Sale"
    : null;
  const dealBadge = effective.onSale
    ? effective.dealLabel?.trim() || null
    : null;
  const sku = displaySku(product.sku, product.name);
  const parsed = parseProductDescription(product.description);
  const highlightFacts = resolveProductHighlightFacts({
    description: product.description,
    shortDescription: product.shortDescription,
    highlights: product.highlights,
  });
  const { upsell, crossSell, related } = resolvePdpRecommendations(
    product,
    getAllProducts(),
    { upsell: 1, crossSell: 4, related: 4 },
  );
  const upsellOffer = upsell[0] ?? null;
  const linkedGroups = product.linkedOptionGroups || [];
  const linkedAvailability: Record<string, boolean> = {};
  if (productHasLinkedOptions(linkedGroups)) {
    for (const group of linkedGroups) {
      for (const opt of group.options) {
        if (opt.slug in linkedAvailability) continue;
        const sibling = getProductBySlug(opt.slug);
        linkedAvailability[opt.slug] = sibling?.available ?? false;
      }
    }
  }

  const crumbs = [
    { label: "Home", href: "/" },
    ...(category
      ? [{ label: category.name, href: category.href }]
      : [{ label: "Shop", href: "/search" }]),
    { label: product.name },
  ];

  return (
    <div className="pb-container py-6 md:py-8">
      <Breadcrumbs items={crumbs} />
      <ProductSidebarDrawer data={nav} activeSlug={product.categorySlug} />

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(240px,260px)_minmax(0,1fr)] lg:gap-8 xl:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain pb-3 [scrollbar-gutter:stable]">
            <ProductSidebar data={nav} activeSlug={product.categorySlug} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:gap-7 xl:gap-8">
            <ProductGallery
              images={
                product.images.length
                  ? product.images
                  : [{ src: product.image, alt: product.imageAlt }]
              }
              name={product.name}
              saleBadge={saleBadge}
              dealBadge={dealBadge}
              available={product.available}
            />

            <div>
              {category ? (
                <Link
                  href={category.href}
                  className="text-sm font-semibold text-pb-pink hover:text-pb-pink-dark"
                >
                  {category.name}
                </Link>
              ) : null}
              <h1 className="mt-1.5 font-display text-2xl font-bold leading-tight text-pb-charcoal md:text-3xl">
                {product.name}
              </h1>
              {sku ? (
                <p
                  className="mt-1.5 text-sm text-pb-muted pb-pdp-meta-swap"
                  key={`sku-${product.id}`}
                >
                  SKU: {sku}
                </p>
              ) : null}

              <ProductAttributeTiles
                key={`attrs-${product.id}`}
                className="mt-3 pb-pdp-meta-swap"
                currentSlug={product.slug}
                facts={highlightFacts}
                linkedGroups={linkedGroups}
                colourVariationsEnabled={Boolean(
                  product.colourVariationsEnabled,
                )}
                ageSuitability={product.ageSuitability}
                categoryHref={category?.href}
                availabilityBySlug={linkedAvailability}
                showAgeDisclaimer
              />

              <div className="mt-3 pb-pdp-meta-swap" key={`price-${product.id}`}>
                {priceLabel ? (
                  <p className="text-2xl font-bold text-pb-charcoal">
                    {regularLabel ? (
                      <span className="mr-3 text-base font-medium text-pb-muted line-through">
                        {regularLabel}
                      </span>
                    ) : null}
                    {(product.sizeVariations?.length ?? 0) > 0 ? (
                      <span className="mr-1 text-base font-medium text-pb-muted">From</span>
                    ) : null}
                    {priceLabel}
                    {saleBadge ? (
                      <span className="ml-2 rounded-full bg-pb-blush px-2 py-0.5 text-xs font-semibold text-pb-pink">
                        {saleBadge}
                      </span>
                    ) : null}
                  </p>
                ) : (
                  <p className="text-pb-muted">Price unavailable from source catalog</p>
                )}
              </div>

              {!product.available ? (
                <p
                  className="mt-2 inline-flex items-center rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm pb-pdp-meta-swap"
                  key={`stock-${product.id}`}
                >
                  Out of stock
                </p>
              ) : (
                <p
                  className="mt-2 text-sm font-semibold text-emerald-700 pb-pdp-meta-swap"
                  key={`stock-${product.id}`}
                >
                  In stock
                </p>
              )}

              <div className="mt-4">
                <ProductActions
                  productId={product.id}
                  productName={product.name}
                  productSlug={product.slug}
                  productUrl={buildPublicProductUrl(product.slug)}
                  sku={sku}
                  available={product.available}
                  unitPrice={effective.price}
                  sizeVariations={product.sizeVariations || []}
                  product={product}
                  attributes={
                    (product.sizeVariations?.length ?? 0) > 0
                      ? []
                      : product.attributes
                          .filter((a) => a.terms.length > 0)
                          .map((a) => ({ name: a.name, terms: a.terms }))
                  }
                />
              </div>

              {upsellOffer ? <PdpUpsellOffer product={upsellOffer} /> : null}
            </div>
          </div>

          <ProductDetailsTabs
            blocks={parsed.blocks}
            specs={parsed.specs}
            productId={product.id}
          />

          <PdpRecommendations crossSell={crossSell} related={related} />
        </div>
      </div>
    </div>
  );
}
