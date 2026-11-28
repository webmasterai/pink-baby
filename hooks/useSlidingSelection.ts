"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { prefersReducedMotion } from "@/lib/motion";

export type SlidingIndicatorStyle = CSSProperties & {
  opacity?: number;
};

/**
 * Measures the selected option and returns absolute indicator styles
 * for a sliding pink selection background.
 */
export function useSlidingSelection(selectedKey: string) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<SlidingIndicatorStyle>({
    opacity: 0,
  });
  const [ready, setReady] = useState(false);

  const measure = useCallback(() => {
    const root = groupRef.current;
    if (!root) return;
    const selected = root.querySelector<HTMLElement>(
      '[aria-checked="true"], [data-selected="true"], .is-selected',
    );
    if (!selected) {
      setStyle({ opacity: 0 });
      return;
    }
    const parent = root.getBoundingClientRect();
    const rect = selected.getBoundingClientRect();
    setStyle({
      opacity: 1,
      width: rect.width,
      height: rect.height,
      transform: `translate3d(${rect.left - parent.left + root.scrollLeft}px, ${
        rect.top - parent.top + root.scrollTop
      }px, 0)`,
    });
    setReady(true);
  }, []);

  useLayoutEffect(() => {
    measure();
    const root = groupRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [selectedKey, measure]);

  const reduced = prefersReducedMotion();

  return {
    groupRef,
    indicatorStyle: style,
    indicatorClassName: [
      "pb-attr-slide-indicator",
      ready && !reduced ? "is-ready" : "",
      reduced ? "is-instant" : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
