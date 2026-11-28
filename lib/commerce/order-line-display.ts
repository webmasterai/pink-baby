/**
 * Format saved order-line / cart variation details for customer and admin UIs.
 * Prefer persisted order-item sku + variant_label (snapshot at checkout).
 */

import {
  formatBuyerBabyAgeLabel,
  type CartBuyerBabyAge,
} from "@/lib/cart-buyer-age";

export type OrderLineDisplayInput = {
  productName: string;
  quantity: number;
  sku?: string | null;
  variantLabel?: string | null;
  buyerBabyAge?: CartBuyerBabyAge | null;
};

/** Secondary line under product name: "Size: 0-3M · SKU: FIX-03 · For: Newborn" */
export function orderLineMeta(input: {
  sku?: string | null;
  variantLabel?: string | null;
  buyerBabyAge?: CartBuyerBabyAge | null;
}): string | null {
  const parts: string[] = [];
  const size = String(input.variantLabel || "").trim();
  const sku = String(input.sku || "").trim();
  if (size) parts.push(`Size: ${size}`);
  if (sku) parts.push(`SKU: ${sku}`);
  if (input.buyerBabyAge) {
    parts.push(`For: ${formatBuyerBabyAgeLabel(input.buyerBabyAge)}`);
  }
  return parts.length ? parts.join(" · ") : null;
}

export function orderLineTitle(input: OrderLineDisplayInput): string {
  return `${input.productName} × ${input.quantity}`;
}
