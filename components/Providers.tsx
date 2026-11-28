"use client";

import { useEffect, type ReactNode } from "react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartProvider } from "@/components/cart/CartContext";
import { DiscountRulesProvider } from "@/components/shop/DiscountRulesProvider";
import { WishlistProvider } from "@/components/wishlist/WishlistContext";
import type { DiscountRule } from "@/lib/cms/types";

export function Providers({
  children,
  discountRules = [],
}: {
  children: ReactNode;
  discountRules?: DiscountRule[];
}) {
  useEffect(() => {
    document.documentElement.classList.add("js-ready");
  }, []);

  return (
    <DiscountRulesProvider rules={discountRules}>
      <CartProvider>
        <WishlistProvider>
          {children}
          <CartDrawer />
        </WishlistProvider>
      </CartProvider>
    </DiscountRulesProvider>
  );
}
