import type { CartBuyerBabyAge } from "@/lib/cart-buyer-age";

export type { CartBuyerBabyAge };

/** Client-side display snapshot for CMS-only products missing from the catalog bundle. */
export type CartProductSnapshot = {
  id: string;
  slug: string;
  name: string;
  image: string;
  imageAlt: string;
  available: boolean;
  sku: string | null;
  pricing: {
    currency: string;
    price: number | null;
    regularPrice: number | null;
    salePrice: number | null;
    onSale: boolean;
  } | null;
  sizeVariations?: {
    id: string;
    sku: string;
    sizeLabel: string;
    price: number;
    compareAtPrice?: number | null;
    stockQuantity: number;
    enabled: boolean;
  }[];
  saleStartsAt?: string | null;
  saleEndsAt?: string | null;
};

export type CartItem = {
  productId: string;
  quantity: number;
  /** Size key `sv:{id}` or legacy attribute JSON. */
  variantKey?: string;
  /**
   * Customer-entered intended baby age for this line (not product suitability).
   * Different ages for the same SKU stay as separate cart lines.
   */
  buyerBabyAge?: CartBuyerBabyAge;
  /** Optional PDP/CMS snapshot so cart UI works for products not in the static catalog. */
  snapshot?: CartProductSnapshot;
};

export type WishlistItem = {
  productId: string;
};

export type NewsletterRecord = {
  email: string;
  createdAt: string;
  source: "website";
};

export type ContactRecord = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};
