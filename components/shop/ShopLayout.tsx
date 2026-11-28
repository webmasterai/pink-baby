import { Suspense, type ReactNode } from "react";
import { AgePreferenceBar } from "@/components/shop/AgePreferenceBar";
import {
  ActiveFilterChips,
  FilterDrawer,
  FilterSidebar,
} from "@/components/shop/FilterSidebar";
import { ListingHeader } from "@/components/shop/ListingHeader";
import { Pagination } from "@/components/shop/CatalogToolbar";
import { AnimatedProductGrid } from "@/components/shop/AnimatedProductGrid";
import type { CategoryNavData } from "@/lib/category-nav-data";
import type { FilterState } from "@/lib/catalog-query";

export function ShopLayout({
  nav,
  basePath,
  state,
  total,
  totalPages,
  makePageHref,
  lockedCategory,
  heading,
  children,
}: {
  nav: CategoryNavData;
  basePath: string;
  state: FilterState;
  total: number;
  totalPages: number;
  makePageHref: (page: number) => string;
  lockedCategory?: string | null;
  /** Page H1 in the product column. Omit when the page already renders an H1. */
  heading?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="hidden lg:block">
        <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain pb-3 [scrollbar-gutter:stable]">
          <FilterSidebar
            data={nav}
            basePath={basePath}
            state={state}
            lockedCategory={lockedCategory}
          />
        </div>
      </aside>
      <div className="min-w-0">
        <FilterDrawer
          data={nav}
          basePath={basePath}
          state={state}
          lockedCategory={lockedCategory}
        />
        <Suspense fallback={null}>
          <AgePreferenceBar basePath={basePath} state={state} />
        </Suspense>
        <ActiveFilterChips state={state} basePath={basePath} nav={nav} />
        <ListingHeader
          title={heading || undefined}
          total={total}
          basePath={basePath}
          state={state}
        />
        {children}
        <Pagination
          page={state.page}
          totalPages={totalPages}
          makeHref={makePageHref}
        />
      </div>
    </div>
  );
}

export function ProductGrid({
  view,
  children,
}: {
  view: "grid" | "list";
  children: ReactNode;
}) {
  return <AnimatedProductGrid view={view}>{children}</AnimatedProductGrid>;
}
