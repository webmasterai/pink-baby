"use client";

import { useLayoutEffect, useRef } from "react";
import { MOTION, prefersReducedMotion } from "@/lib/motion";

type RectMap = Map<string, DOMRect>;

/**
 * FLIP rearrange for listing grids. Uses stable data-flip-id attributes.
 * Skips first paint and reduced-motion. Interruptible via transform only.
 */
export function useFlipLayout(
  containerRef: React.RefObject<HTMLElement | null>,
  depsKey: string,
) {
  const prevRects = useRef<RectMap>(new Map());
  const primed = useRef(false);

  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const nodes = [
      ...root.querySelectorAll<HTMLElement>("[data-flip-id]"),
    ];
    const next: RectMap = new Map();
    for (const el of nodes) {
      const id = el.dataset.flipId;
      if (!id) continue;
      next.set(id, el.getBoundingClientRect());
    }

    if (!primed.current) {
      primed.current = true;
      prevRects.current = next;
      return;
    }

    if (prefersReducedMotion()) {
      prevRects.current = next;
      return;
    }

    for (const el of nodes) {
      const id = el.dataset.flipId;
      if (!id) continue;
      const first = prevRects.current.get(id);
      const last = next.get(id);
      if (!first || !last) continue;
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;

      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.style.transition = "none";
      // Force reflow then animate to identity.
      void el.offsetWidth;
      el.style.transition = `transform ${MOTION.flip}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      el.style.transform = "";
    }

    prevRects.current = next;

    const clear = window.setTimeout(() => {
      for (const el of nodes) {
        el.style.transition = "";
        el.style.transform = "";
      }
    }, MOTION.flip + 40);

    return () => window.clearTimeout(clear);
  }, [containerRef, depsKey]);
}
