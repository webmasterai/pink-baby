"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconChevronRight } from "@/components/icons";

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
};

/**
 * Hero / marketing CTA only: rolling label + clipped arrow.
 * Purchase buttons must not use this component.
 */
export function MarketingCta({ href, children, className = "" }: Props) {
  const label = typeof children === "string" ? children : null;

  return (
    <Link
      href={href}
      className={`pb-btn pb-btn-primary pb-home-cta pb-motion-cta ${className}`.trim()}
    >
      <span className="pb-motion-cta-clip" aria-hidden={label ? true : undefined}>
        <span className="pb-motion-cta-track">
          <span className="pb-motion-cta-label">{children}</span>
          {label ? (
            <span className="pb-motion-cta-label" aria-hidden="true">
              {label}
            </span>
          ) : null}
        </span>
      </span>
      {label ? <span className="sr-only">{label}</span> : null}
      <span className="pb-motion-cta-arrow-clip" aria-hidden="true">
        <IconChevronRight className="pb-motion-cta-arrow pb-btn-arrow" />
      </span>
    </Link>
  );
}
