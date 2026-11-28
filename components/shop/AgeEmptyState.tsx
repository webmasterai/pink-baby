import Link from "next/link";
import { ClearAgeLink } from "@/components/shop/ClearAgeLink";
import { formatBabyAgeLabel, normalizeAgeMonths } from "@/lib/baby-age";
import { buildFilterHref, type FilterState } from "@/lib/catalog-query";

type Props = {
  basePath: string;
  state: FilterState;
};

export function AgeEmptyState({ basePath, state }: Props) {
  const ageMonths =
    state.ageMonths === "" ? null : normalizeAgeMonths(state.ageMonths);
  const withAge = buildFilterHref(basePath, { ...state, page: 1 });
  const changeHref = `${withAge}${withAge.includes("?") ? "&" : "?"}changeAge=1`;
  const browseAllHref = buildFilterHref(basePath, {
    ...state,
    ageMonths: "",
    page: 1,
  });

  return (
    <div className="rounded-2xl border border-dashed border-pb-border bg-pb-ivory px-6 py-12 text-center">
      <h2 className="font-display text-xl font-bold text-pb-charcoal">
        No products for this age
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-pb-muted">
        {ageMonths != null
          ? `We couldn’t find verified age-matched products for ${formatBabyAgeLabel(ageMonths)} with your current filters.`
          : "We couldn’t find verified age-matched products with your current filters."}{" "}
        Products without verified age data are not shown as age matches.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href={changeHref} className="pb-btn pb-btn-primary">
          Change Age
        </Link>
        <ClearAgeLink href={browseAllHref} className="pb-btn pb-btn-outline">
          Browse All Products
        </ClearAgeLink>
      </div>
    </div>
  );
}
