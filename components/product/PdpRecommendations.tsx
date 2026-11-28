"use client";

import { useId, useMemo, useState } from "react";
import type { Product } from "@/content/products-client";
import { ProductCard } from "@/components/product/ProductCard";

type TabId = "pairs" | "similar";

type Props = {
  crossSell: Product[];
  related: Product[];
};

const MOBILE_PREVIEW = 2;

export function PdpRecommendations({ crossSell, related }: Props) {
  const baseId = useId();
  const tabs = useMemo(() => {
    const list: { id: TabId; label: string; products: Product[] }[] = [];
    if (crossSell.length > 0) {
      list.push({ id: "pairs", label: "Pairs well with", products: crossSell });
    }
    if (related.length > 0) {
      list.push({
        id: "similar",
        label: "Similar products",
        products: related,
      });
    }
    return list;
  }, [crossSell, related]);

  const defaultTab = tabs[0]?.id ?? "pairs";
  const [tab, setTab] = useState<TabId>(defaultTab);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  if (tabs.length === 0) return null;

  const active = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  const products = active.products;
  const count = products.length;
  const mobileHidden = !mobileExpanded && count > MOBILE_PREVIEW;

  return (
    <section className="mt-8" aria-label="Product recommendations">
      <div
        role="tablist"
        aria-label="Recommendation groups"
        className="flex flex-wrap gap-2 border-b border-pb-border"
      >
        {tabs.map((t) => {
          const selected = active.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${baseId}-${t.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              className={`pb-tab-btn -mb-px border-b-2 px-3 py-2 text-sm font-bold md:px-4 ${
                selected
                  ? "border-transparent text-pb-pink"
                  : "border-transparent text-pb-muted hover:text-pb-charcoal"
              }`}
              onClick={() => {
                setTab(t.id);
                setMobileExpanded(false);
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-${active.id}`}
        className="pt-5"
      >
        <div
          className={`pb-pdp-rec-grid ${count <= 2 ? "is-compact" : ""}`}
          data-count={count}
        >
          {products.map((p, index) => (
            <div
              key={p.id}
              className={`pb-product-card-slot pb-pdp-rec-slot ${
                mobileHidden && index >= MOBILE_PREVIEW ? "max-md:hidden" : ""
              }`}
            >
              <ProductCard product={p} />
            </div>
          ))}
        </div>

        {count > MOBILE_PREVIEW ? (
          <div className="mt-4 md:hidden">
            <button
              type="button"
              className="w-full rounded-full border border-pb-border bg-white px-4 py-2.5 text-sm font-semibold text-pb-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink"
              aria-expanded={mobileExpanded}
              onClick={() => setMobileExpanded((v) => !v)}
            >
              {mobileExpanded ? "Show less" : "Show more"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
