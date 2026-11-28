import type { Metadata } from "next";
import { ProductCard } from "@/components/product/ProductCard";
import { AgeEmptyState } from "@/components/shop/AgeEmptyState";
import { ProductGrid, ShopLayout } from "@/components/shop/ShopLayout";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { getProductById } from "@/content/products";
import { getCategoryNavData } from "@/lib/category-nav-data";
import {
  buildFilterHref,
  filterSortPaginate,
  filterStateFromSearchParams,
} from "@/lib/catalog-query";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { getPromoCampaignsPayload } from "@/lib/cms/promo-campaigns";
import { campaignTargetProductIds } from "@/lib/cms/promo-offer-summary";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { storeTodayDateString } from "@/lib/store-time";

type Props = {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { campaignId: rawId } = await params;
  const campaignId = decodeURIComponent(rawId || "").trim();
  const campaigns = getPromoCampaignsPayload({ preview: false }).campaigns;
  const campaign = campaigns.find((c) => c.id === campaignId);
  const title = campaign?.title?.trim()
    ? `${campaign.title} · Offers`
    : "Offers";
  return {
    title,
    description:
      campaign?.message?.trim() ||
      "Shop Pink Baby products included in this promotional offer.",
  };
}

export default async function CampaignOffersPage({
  params,
  searchParams,
}: Props) {
  const { campaignId: rawId } = await params;
  const campaignId = decodeURIComponent(rawId || "").trim();
  const sp = await searchParams;
  const preview = await resolveCmsPreview(sp.preview);
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const state = filterStateFromSearchParams(sp);
  const nav = getCategoryNavData();
  const campaigns = getPromoCampaignsPayload({ preview }).campaigns;
  const campaign = campaigns.find((c) => c.id === campaignId) || null;
  const today = storeTodayDateString();
  const basePath = `/offers/${encodeURIComponent(campaignId)}`;

  const targetIds = campaign
    ? campaignTargetProductIds(campaign, discountRules, today)
    : [];
  const products = targetIds
    .map((id) => getProductById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const page = filterSortPaginate(products, {
    q: state.q,
    categories: state.categories,
    availability: state.availability,
    onSale: state.onSale,
    discountRules,
    minPrice: state.minPrice ? Number(state.minPrice) : null,
    maxPrice: state.maxPrice ? Number(state.maxPrice) : null,
    ageMonths: state.ageMonths === "" ? null : Number(state.ageMonths),
    sort: (state.sort || "featured") as
      | "featured"
      | "arrival-desc"
      | "published-desc"
      | "price-asc"
      | "price-desc"
      | "name-asc"
      | "name-desc",
    page: state.page,
    pageSize: 24,
  });

  const filterState = { ...state, page: page.page };
  const hasFilters =
    Boolean(state.q.trim()) ||
    state.categories.length > 0 ||
    Boolean(state.availability) ||
    state.onSale ||
    Boolean(state.minPrice) ||
    Boolean(state.maxPrice) ||
    (state.ageMonths !== "" && state.ageMonths != null);

  const heading = campaign?.title?.trim() || "Offers";
  const crumbLabel = campaign?.offerBadge?.trim() || heading;

  return (
    <div className="bg-white">
      <div className="pb-container py-5 md:py-7">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: crumbLabel },
          ]}
        />
        <ShopLayout
          nav={nav}
          basePath={basePath}
          state={filterState}
          total={page.total}
          totalPages={page.totalPages}
          heading={heading}
          makePageHref={(p) =>
            buildFilterHref(basePath, { ...filterState, page: p }, false)
          }
        >
          {page.total === 0 ? (
            state.ageMonths !== "" && state.ageMonths != null ? (
              <AgeEmptyState basePath={basePath} state={filterState} />
            ) : !campaign ? (
              <EmptyState
                title="Offer not found"
                description="This campaign link is invalid or no longer available."
                actionHref="/search"
                actionLabel="Browse all products"
              />
            ) : hasFilters ? (
              <EmptyState
                title="No products match"
                description="Clear filters or browse the full catalog."
                actionHref={basePath}
                actionLabel="Clear filters"
              />
            ) : (
              <EmptyState
                title="No eligible products right now"
                description="Linked discount rules may be inactive, conflicted, or have no product assignments."
                actionHref="/search"
                actionLabel="Browse all products"
              />
            )
          ) : (
            <ProductGrid view={state.view}>
              {page.items.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  layout={state.view}
                />
              ))}
            </ProductGrid>
          )}
        </ShopLayout>
      </div>
    </div>
  );
}
