import { ListingSortControls } from "@/components/shop/ListingSortControls";
import type { FilterState } from "@/lib/catalog-query";

type Props = {
  /** When set, renders the page H1. Omit when another page banner already owns the H1. */
  title?: string;
  total: number;
  basePath: string;
  state: FilterState;
};

/**
 * Compact listing column header: optional left-aligned H1 + count, sort/view on the right.
 */
export function ListingHeader({ title, total, basePath, state }: Props) {
  return (
    <div className="mb-4 border-b border-pb-border pb-3 md:mb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          {title ? (
            <h1 className="pb-heading-mask font-display text-2xl font-bold tracking-tight text-pb-charcoal md:text-[1.875rem] lg:text-[2rem]">
              <span className="pb-heading-line">{title}</span>
            </h1>
          ) : null}
          <p className={`text-sm text-pb-muted ${title ? "mt-1" : ""}`}>
            <span className="font-semibold text-pb-charcoal">{total}</span>{" "}
            product{total === 1 ? "" : "s"}
          </p>
        </div>
        <ListingSortControls basePath={basePath} state={state} />
      </div>
    </div>
  );
}
