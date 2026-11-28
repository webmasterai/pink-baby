import type { CartBuyerBabyAge } from "@/lib/cart-buyer-age";
import { orderLineMeta, orderLineTitle } from "@/lib/commerce/order-line-display";

type Props = {
  productName: string;
  quantity: number;
  sku?: string | null;
  variantLabel?: string | null;
  buyerBabyAge?: CartBuyerBabyAge | null;
  className?: string;
};

/** Product name + qty with optional Size/SKU/baby-age from the saved order-line snapshot. */
export function OrderLineText({
  productName,
  quantity,
  sku,
  variantLabel,
  buyerBabyAge,
  className,
}: Props) {
  const meta = orderLineMeta({ sku, variantLabel, buyerBabyAge });
  return (
    <span className={className}>
      <span className="block">
        {orderLineTitle({ productName, quantity, sku, variantLabel, buyerBabyAge })}
      </span>
      {meta ? (
        <span className="mt-0.5 block text-xs text-pb-muted">{meta}</span>
      ) : null}
    </span>
  );
}
