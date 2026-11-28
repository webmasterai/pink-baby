import type { Metadata } from "next";
import { ProductCard } from "@/components/product/ProductCard";
import { AgeEmptyState } from "@/components/shop/AgeEmptyState";
import { ProductGrid, ShopLayout } from "@/components/shop/ShopLayout";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSaleDestinationProducts } from "@/content/products";
import { getCategoryNavData } from "@/lib/category-nav-data";
import {
  buildFilterHref,
  filterSortPaginate,
  filterStateFromSearchParams,
} from "@/lib/catalog-query";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { saleListingHeading } from "@/lib/listing-heading";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: saleListingHeading(),
  description: "The latest published Pink Baby products, newest first.",
};

export default async function SalePage({ searchParams }: Props) {
  const sp = await searchParams;
  const preview = await resolveCmsPreview(sp.preview);
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const state = filterStateFromSearchParams(sp);
  const nav = getCategoryNavData();
  const basePath = "/sale";
  const products = getSaleDestinationProducts();
  const sort =
    !state.sort || state.sort === "featured"
      ? "published-desc"
      : state.sort;
  const page = filterSortPaginate(products, {
    q: state.q,
    categories: state.categories,
    availability: state.availability,
    onSale: state.onSale,
    discountRules,
    minPrice: state.minPrice ? Number(state.minPrice) : null,
    maxPrice: state.maxPrice ? Number(state.maxPrice) : null,
    ageMonths: state.ageMonths === "" ? null : Number(state.ageMonths),
    sort: sort as "published-desc",
    page: state.page,
    pageSize: 24,
  });

  const filterState = { ...state, sort, page: page.page };
  const hasFilters =
    Boolean(state.q.trim()) ||
    state.categories.length > 0 ||
    Boolean(state.availability) ||
    state.onSale ||
    Boolean(state.minPrice) ||
    Boolean(state.maxPrice) ||
    (state.ageMonths !== "" && state.ageMonths != null);

  return (
    <div className="bg-white">
      <div className="pb-container py-5 md:py-7">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "Sale" }]}
        />
        <ShopLayout
          nav={nav}
          basePath={basePath}
          state={filterState}
          total={page.total}
          totalPages={page.totalPages}
          heading={saleListingHeading()}
          makePageHref={(p) =>
            buildFilterHref(basePath, { ...filterState, page: p }, false)
          }
        >
          {page.total === 0 ? (
            state.ageMonths !== "" && state.ageMonths != null ? (
              <AgeEmptyState basePath={basePath} state={filterState} />
            ) : hasFilters ? (
              <EmptyState
                title="No products match"
                description="Clear filters or browse the full catalog."
                actionHref={basePath}
                actionLabel="Clear filters"
              />
            ) : (
              <EmptyState
                title="No published products yet"
                description="Published products will appear here automatically."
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
