"use client";

import { createContext, useContext } from "react";
import type { DiscountRule } from "@/lib/cms/types";

const DiscountRulesContext = createContext<DiscountRule[]>([]);

export function DiscountRulesProvider({
  rules,
  children,
}: {
  rules: DiscountRule[];
  children: React.ReactNode;
}) {
  return (
    <DiscountRulesContext.Provider value={rules}>
      {children}
    </DiscountRulesContext.Provider>
  );
}

export function useDiscountRules(): DiscountRule[] {
  return useContext(DiscountRulesContext);
}
