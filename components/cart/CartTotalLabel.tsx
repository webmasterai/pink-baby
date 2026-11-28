"use client";

import { useMemo } from "react";
import { useCart } from "@/components/cart/CartContext";
import { formatPkr } from "@/content/catalog";
import { resolveCartProduct } from "@/lib/cart-product";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";
import { siteConfig } from "@/content/site";

export function CartTotalLabel() {
  const { items, ready } = useCart();
  const discountRules = useDiscountRules();
  const total = useMemo(() => {
    return items.reduce((sum, item) => {
      const product = resolveCartProduct(item, discountRules);
      const unit = product?.pricing?.price;
      if (unit == null) return sum;
      return sum + unit * item.quantity;
    }, 0);
  }, [items, discountRules]);

  if (!ready) return <>{siteConfig.currencySymbol} 0</>;
  return <>{formatPkr(total) || `${siteConfig.currencySymbol} 0`}</>;
}
