"use client";

import {
  Children,
  isValidElement,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFlipLayout } from "@/hooks/useFlipLayout";

/**
 * Listing grid: immediate paint (no re-stagger on filter) + FLIP rearrange
 * for products that remain visible across URL-driven filter/sort changes.
 */
export function AnimatedProductGrid({
  view,
  children,
}: {
  view: "grid" | "list";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const childArray = Children.toArray(children);

  const depsKey = useMemo(
    () =>
      childArray
        .map((child) => (isValidElement(child) ? String(child.key ?? "") : ""))
        .join("|"),
    [childArray],
  );

  useFlipLayout(ref, depsKey);

  const items = childArray.map((child) => {
    if (!isValidElement(child)) return child;
    return (
      <div
        key={child.key}
        className={
          view === "list"
            ? "pb-flip-item"
            : "pb-product-card-slot pb-flip-item"
        }
      >
        {child}
      </div>
    );
  });

  if (view === "list") {
    return (
      <div ref={ref} className="flex flex-col gap-3">
        {items}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 md:gap-4"
    >
      {items}
    </div>
  );
}
