/**
 * Shared motion timings (ms). Keep in sync with CSS tokens in globals.css.
 * CSS-first system — no second animation framework.
 */
export const MOTION = {
  hover: 180,
  fast: 180,
  press: 120,
  reveal: 520,
  confirm: 900,
  heart: 400,
  badge: 520,
  error: 720,
  accordion: 300,
  drawer: 340,
  staggerStep: 55,
  /** Quick View open/close + shared-element fallback */
  quickView: 320,
  /** Sliding option indicator */
  selection: 260,
  /** FLIP product grid rearrange */
  flip: 360,
  /** Cart line exit */
  cartExit: 280,
  /** Marketing CTA roll */
  ctaRoll: 420,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
