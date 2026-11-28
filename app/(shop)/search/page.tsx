import type { Metadata } from "next";
import { ProductCard } from "@/components/product/ProductCard";
import { AgeEmptyState } from "@/components/shop/AgeEmptyState";
import { ProductGrid, ShopLayout } from "@/components/shop/ShopLayout";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { getAllProducts } from "@/content/products";
import { getCategoryNavData } from "@/lib/category-nav-data";
import {
  buildFilterHref,
  filterSortPaginate,
  filterStateFromSearchParams,
} from "@/lib/catalog-query";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { searchListingHeading } from "@/lib/listing-heading";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "Shop",
};

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const preview = await resolveCmsPreview(sp.preview);
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const state = filterStateFromSearchParams(sp);
  const nav = getCategoryNavData();
  const page = filterSortPaginate(getAllProducts(), {
    q: state.q,
    categories: state.categories,
    availability: state.availability,
    onSale: state.onSale,
    discountRules,
    minPrice: state.minPrice ? Number(state.minPrice) : null,
    maxPrice: state.maxPrice ? Number(state.maxPrice) : null,
    ageMonths: state.ageMonths === "" ? null : Number(state.ageMonths),
    sort: state.sort as "featured",
    page: state.page,
    pageSize: 24,
  });

  const basePath = "/search";
  const heading = searchListingHeading(state.q);
  const crumbLabel = state.q.trim() ? "Search Results" : "All products";

  return (
    <div className="bg-white">
      <div className="pb-container py-5 md:py-7">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: crumbLabel }]}
        />
        <ShopLayout
          nav={nav}
          basePath={basePath}
          state={{ ...state, page: page.page }}
          total={page.total}
          totalPages={page.totalPages}
          heading={heading}
          makePageHref={(p) =>
            buildFilterHref(basePath, { ...state, page: p }, false)
          }
        >
          {page.total === 0 ? (
            state.ageMonths !== "" && state.ageMonths != null ? (
              <AgeEmptyState basePath={basePath} state={state} />
            ) : (
              <EmptyState
                title="No products found"
                description="Try clearing filters or a shorter keyword."
                actionHref={basePath}
                actionLabel="Clear filters"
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
