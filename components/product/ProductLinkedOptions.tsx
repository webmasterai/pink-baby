"use client";

import { useRouter } from "next/navigation";
import type { LinkedOptionGroup } from "@/lib/commerce/linked-options";

type Props = {
  groups: LinkedOptionGroup[];
  currentSlug: string;
  /** Optional availability by slug for sibling products. */
  availabilityBySlug?: Record<string, boolean>;
  className?: string;
};

/**
 * Selector that navigates to an existing sibling product URL.
 * Does not mutate cart SKUs — each choice is a real catalog product.
 */
export function ProductLinkedOptions({
  groups,
  currentSlug,
  availabilityBySlug,
  className,
}: Props) {
  const router = useRouter();
  if (!groups.length) return null;

  return (
    <div className={className ?? "space-y-3"}>
      {groups.map((group) => {
        const current = group.options.some((o) => o.slug === currentSlug)
          ? currentSlug
          : "";
        return (
          <label key={`${group.axis}-${group.label}`} className="block text-sm font-semibold">
            {group.label}
            <select
              className="pb-input mt-1.5"
              value={current}
              aria-label={group.label}
              onChange={(e) => {
                const next = e.target.value;
                if (!next || next === currentSlug) return;
                router.push(`/product/${next}`);
              }}
            >
              {!current ? <option value="">Select {group.label.toLowerCase()}</option> : null}
              {group.options.map((opt) => {
                const available = availabilityBySlug?.[opt.slug];
                const oos = available === false;
                return (
                  <option key={opt.slug} value={opt.slug}>
                    {opt.label}
                    {oos ? " (out of stock)" : ""}
                  </option>
                );
              })}
            </select>
          </label>
        );
      })}
    </div>
  );
}
