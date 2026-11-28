import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product/ProductCard";
import { AgeEmptyState } from "@/components/shop/AgeEmptyState";
import { ProductGrid, ShopLayout } from "@/components/shop/ShopLayout";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getAllCategoriesFlat,
  getCategoryBySlug,
  getChildCategories,
} from "@/content/categories";
import { getProductsByCategory } from "@/content/products";
import { getCategoryNavData } from "@/lib/category-nav-data";
import {
  buildFilterHref,
  filterSortPaginate,
  filterStateFromSearchParams,
} from "@/lib/catalog-query";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { categoryListingHeading } from "@/lib/listing-heading";

type Props = {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export function generateStaticParams() {
  return getAllCategoriesFlat().map((c) => {
    if (c.parentSlug) return { slug: [c.parentSlug, c.slug] };
    return { slug: [c.slug] };
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const current = slug[slug.length - 1];
  const category = getCategoryBySlug(current || "");
  if (!category) return { title: "Category" };
  return {
    title: categoryListingHeading(category.slug, category.name),
    description: category.description,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  if (!slug?.length) notFound();

  const currentSlug = slug[slug.length - 1]!;
  const category = getCategoryBySlug(currentSlug);
  if (!category) notFound();

  if (slug.length > 1) {
    const parent = getCategoryBySlug(slug[0]!);
    if (!parent || category.parentSlug !== parent.slug) notFound();
  }

  const preview = await resolveCmsPreview(sp.preview);
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const children = getChildCategories(currentSlug);
  const basePath = category.href;
  const nav = getCategoryNavData();
  const state = filterStateFromSearchParams(sp);

  const scoped = getProductsByCategory(currentSlug);
  const refineCats = state.categories.filter((c) => c !== currentSlug);
  const page = filterSortPaginate(scoped, {
    q: state.q,
    categories: refineCats,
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

  const crumbs = [
    { label: "Home", href: "/" },
    ...(slug.length > 1
      ? [
          {
            label: getCategoryBySlug(slug[0]!)?.name || slug[0]!,
            href: `/category/${slug[0]}`,
          },
        ]
      : []),
    { label: category.name },
  ];

  const heading = categoryListingHeading(category.slug, category.name);

  return (
    <div className="bg-white">
      <div className="pb-container py-5 md:py-7">
        <Breadcrumbs items={crumbs} />

        {children.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-2 md:mb-5">
            {children.map((child) => (
              <Link
                key={child.slug}
                href={child.href}
                className="rounded-full border border-pb-border bg-white px-4 py-2 text-sm font-semibold text-pb-charcoal hover:border-pb-pink hover:text-pb-pink"
              >
                {child.displayName}
              </Link>
            ))}
          </div>
        ) : null}

        <ShopLayout
          nav={nav}
          basePath={basePath}
          state={{ ...state, page: page.page }}
          total={page.total}
          totalPages={page.totalPages}
          lockedCategory={currentSlug}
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
                title="No products match"
                description="Try clearing filters or browse a related category."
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
