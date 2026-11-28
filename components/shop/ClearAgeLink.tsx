"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { writeStoredAgePreference } from "@/lib/baby-age";

export function ClearAgeLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => writeStoredAgePreference({ status: "dismissed" })}
    >
      {children}
    </Link>
  );
}
