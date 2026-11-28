"use client";

import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/content/products-client";
import { formatPkr } from "@/content/catalog";
import { resolveEffectiveProductPricing } from "@/lib/commerce/effective-pricing";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";

type Props = {
  product: Product;
};

/** Compact “You may prefer” alternative — links to the other PDP (never silent replace). */
export function PdpUpsellOffer({ product }: Props) {
  const rules = useDiscountRules();
  const effective = resolveEffectiveProductPricing(product, {
    rules,
    productId: product.id,
  });
  const priceLabel = formatPkr(effective.price);
  const href = `/product/${product.slug}`;

  return (
    <aside
      className="mt-6 rounded-xl border border-pb-border bg-[#faf8f7] p-3"
      aria-label="You may prefer"
    >
      <p className="text-xs font-bold uppercase tracking-wide text-pb-charcoal">
        You may prefer
      </p>
      <div className="mt-2.5 flex items-center gap-3">
        <Link
          href={href}
          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-pb-border/70 bg-white"
          aria-hidden="true"
          tabIndex={-1}
        >
          <Image
            src={product.image}
            alt=""
            fill
            sizes="56px"
            className="object-contain p-1"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={href}
            className="line-clamp-2 text-sm font-semibold leading-snug text-pb-charcoal hover:text-pb-pink"
          >
            {product.name}
          </Link>
          <p className="mt-0.5 text-sm font-bold text-pb-charcoal">
            {priceLabel || "Price on request"}
          </p>
        </div>
        <Link
          href={href}
          className="shrink-0 rounded-full border border-pb-border bg-white px-3 py-2 text-xs font-semibold text-pb-charcoal transition-colors hover:border-pb-pink/40 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink"
        >
          View option
        </Link>
      </div>
    </aside>
  );
}
