import type { LinkedOptionGroup } from "@/lib/commerce/linked-options";
import type { SizeVariation } from "@/lib/commerce/size-variations";

export type CmsRole = "owner" | "admin" | "editor" | "order_manager" | "customer";

export type DocStatus = "draft" | "published";

export type CmsDocumentKey =
  | "site"
  | "home"
  | "nav"
  | "header"
  | "footer"
  | "contact"
  | "shipping_payments"
  | "seo_defaults"
  | "promo_campaigns"
  | "discount_rules"
  | "page:about"
  | "page:contact"
  | "page:delivery"
  | "page:returns"
  | "page:faq"
  | "page:privacy"
  | "page:terms"
  | "page:cart"
  | "page:checkout"
  | "page:account"
  | "page:order-tracking"
  | "page:wishlist"
  | "page:empty-states";

/** Festival/deal storefront popup campaign (CMS draft/publish). */
export type PromoCampaign = {
  id: string;
  title: string;
  message: string;
  image: string;
  imageAlt: string;
  /** Optional customer-facing badge text only — never invent urgency. */
  offerBadge: string;
  /**
   * Product images use contain (full product visible);
   * lifestyle photos use cover (crop with optional focal point).
   */
  imageFit: "contain" | "cover";
  /** CSS object-position for cover images, e.g. "50% 40%". Ignored for contain. */
  imageObjectPosition: string;
  ctaLabel: string;
  ctaHref: string;
  /**
   * Discount Rules linked to this campaign. Offer % / amount is derived from
   * currently effective discounts on assigned products — never from badge text.
   */
  discountRuleIds: string[];
  /** Inclusive start date YYYY-MM-DD in store timezone; null = already started. */
  startsOn: string | null;
  /** Inclusive end date YYYY-MM-DD; null = open-ended. */
  endsOn: string | null;
  enabled: boolean;
  /** Higher wins when multiple campaigns overlap. */
  priority: number;
};

export type PromoCampaignsPayload = {
  campaigns: PromoCampaign[];
};

export type PromoCampaignStatus =
  | "disabled"
  | "scheduled"
  | "active"
  | "expired";

/** Reusable storefront discount rule (resolved at read time; base prices stay intact). */
export type DiscountRuleAssignment = {
  productId: string;
  variationId: string | null;
};

export type DiscountRule = {
  id: string;
  internalName: string;
  /**
   * Numeric discount badge on product cards, e.g. "10% OFF".
   * Always derived from type/value — never trust free-typed percent text.
   */
  badgeLabel: string;
  /** Optional campaign / event label, e.g. "Festival Offer". */
  dealLabel: string;
  type: "percent" | "fixed";
  value: number;
  enabled: boolean;
  startsOn: string | null;
  endsOn: string | null;
  assignments: DiscountRuleAssignment[];
};

export type DiscountRulesPayload = {
  rules: DiscountRule[];
};

export type SiteLogos = {
  primary: string;
  favicon: string;
  primaryAlt?: string;
};

export type SiteCmsPayload = {
  name: string;
  legalName: string;
  tagline: string;
  description: string;
  announcement: string;
  announcementVisible: boolean;
  logos: SiteLogos;
  contact: {
    addressLines: string[];
    whatsapp: { display: string; href: string; e164: string };
    call: { display: string; href: string };
    phones: { display: string; href: string; label: string }[];
    email: string;
    emailHref: string;
  };
  social: {
    facebook: string;
    instagram: string;
    youtube: string;
    pinterest: string;
  };
};

export type HomeCmsPayload = {
  sections: {
    key: string;
    visible: boolean;
    order: number;
  }[];
  hero: {
    line1: string;
    line2: string;
    support: string;
    cta: string;
    ctaHref: string;
    image: string;
    imageMobile: string;
    imageAlt?: string;
    imageMobileAlt?: string;
    objectPosition?: string;
    objectPositionMobile?: string;
  };
  benefits: { title: string; text: string; icon: string }[];
  categoriesHeading: string;
  categoriesSub: string;
  /** Homepage Hot Picks section copy (Sale-category products; CMS field keys retained). */
  newArrivalsHeading: string;
  newArrivalsSub: string;
  featuredHeading: string;
  featuredSub: string;
  promo: {
    heading: string;
    text: string;
    cta: string;
    ctaHref: string;
    image: string;
    imageAlt?: string;
    objectPosition?: string;
  };
  categoryItems?: {
    slug: string;
    titleOverride?: string;
    imageOverride?: string;
    imageAltOverride?: string;
  }[];
  featuredProductIds?: string[];
  newsletter: {
    heading: string;
    text: string;
    successMessage: string;
  };
};

export type NavItem = {
  id: string;
  label: string;
  href: string;
  visible: boolean;
  children?: NavItem[];
};

export type NavCmsPayload = {
  items: NavItem[];
};

export type FooterLink = {
  label: string;
  href: string;
  visible?: boolean;
};

export type FooterColumn = {
  title: string;
  visible?: boolean;
  links: FooterLink[];
};

export type FooterCmsPayload = {
  columns: FooterColumn[];
  blurb: string;
  showContact: boolean;
  showSocial: boolean;
  /** Optional copyright line; empty uses default template with legalName. */
  copyrightText?: string;
};

export type HeaderCmsPayload = {
  announcement: string;
  announcementVisible: boolean;
  showSearch: boolean;
  showWishlist: boolean;
  showAccount: boolean;
  /** Recently-purchased storefront toast. Default on when unset. */
  salesNotificationsEnabled?: boolean;
  /** Logo display height in px (clamped ~32–64 on render). */
  logoMaxHeightPx?: number;
  /**
   * CSS background for the top contact strip (WhatsApp / phone / tagline / email).
   * Prefer a full-width gradient; empty/solid values fall back to the default gradient.
   */
  chromeBackground?: string;
  searchPlaceholder?: string;
  accountLabel?: string;
  wishlistLabel?: string;
  cartLabel?: string;
  saleBadgeLabel?: string;
  saleBadgeVisible?: boolean;
  saleHref?: string;
};

export type PageSection =
  | {
      type: "richtext";
      id: string;
      heading?: string;
      body: string;
      image?: { src: string; alt: string };
    }
  | { type: "list"; id: string; heading?: string; items: string[] }
  | { type: "faq"; id: string; items: { question: string; answer: string }[] };

export type PageCmsPayload = {
  title: string;
  intro: string;
  sections: PageSection[];
  seo: {
    title: string;
    description: string;
    noindex: boolean;
    ogImage: string;
  };
};

export type ProductRecord = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  status: "draft" | "published" | "archived";
  available: boolean;
  featured: boolean;
  primaryCategorySlug: string | null;
  categorySlugs: string[];
  shortDescription: string;
  description: string;
  /** Compact PDP/Quick View bullets. Empty means derive from description. */
  highlights: string[];
  /** Inclusive minimum age in months; null when unspecified or all ages. */
  ageMinMonths: number | null;
  /** Inclusive maximum age in months; null means open-ended (e.g. 6M+) or unspecified. */
  ageMaxMonths: number | null;
  /** Explicitly suitable for all ages (distinct from unspecified). */
  ageAllAges: boolean;
  /** Staff reviewed age fields; when true and unspecified, do not auto-extract. */
  ageReviewed: boolean;
  image: string;
  imageAlt: string;
  images: { src: string; alt: string }[];
  pricing: {
    currency: string;
    price: number | null;
    regularPrice: number | null;
    salePrice: number | null;
    onSale: boolean;
  } | null;
  attributes: {
    name: string;
    taxonomy: string;
    hasVariations: boolean;
    terms: string[];
  }[];
  stockStatus: string;
  sourceUrl: string;
  seo: {
    title: string;
    description: string;
    ogImage: string;
  };
  relatedProductIds: string[];
  /**
   * Explicit cart upsell alternatives (replace-the-line). Empty by default —
   * never auto-filled from category or linked options.
   */
  upsellProductIds: string[];
  /**
   * Explicit cart cross-sell complements (add-alongside). Empty by default —
   * never auto-filled from category or related products.
   */
  crossSellProductIds: string[];
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  /**
   * Explicit New Arrivals flag. Never inferred from updatedAt or Sale.
   * Storefront shows only published products with this set true.
   * Not required for the /sale “newly published” flow (see firstPublishedAt).
   */
  isNewArrival: boolean;
  /**
   * Arrival calendar date `YYYY-MM-DD` in the store timezone.
   * Preserved when the New Arrivals flag is toggled off/on.
   */
  arrivalDate: string | null;
  /**
   * ISO timestamp of the first time this product became published.
   * Set once on first publication; preserved across edits, unpublish, and republish.
   * Never inferred from updatedAt. Null while never published.
   */
  firstPublishedAt: string | null;
  /**
   * Optional size SKUs. Empty = simple product (legacy single price/SKU/availability).
   * Do not invent rows for catalog imports — staff enter real variations via CMS.
   */
  sizeVariations: SizeVariation[];
  /**
   * Cross-product selectors (capacity/colour/flow) that navigate to sibling product URLs.
   * Does not create sellable SKUs — each option is an existing product.
   * Colour options may carry swatch/image metadata; stock stays on each sibling
   * (and that sibling’s sizeVariations when sizes apply).
   */
  linkedOptionGroups: LinkedOptionGroup[];
  /**
   * Explicit storefront gate for colour linked options. Default false.
   * Colour rows may be authored in CMS while this stays off — no selector,
   * cart, or checkout impact until enabled.
   */
  colourVariationsEnabled: boolean;
  /**
   * Simple-product numeric stock. null = untracked (boolean `available` only).
   * Ignored when sizeVariations is non-empty.
   */
  stockQuantity: number | null;
  stockVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CategoryRecord = {
  id: string;
  sourceId: number | null;
  slug: string;
  name: string;
  displayName: string;
  parentSlug: string | null;
  description: string;
  image: string;
  navOrder: number;
  visible: boolean;
  href: string;
  filterAttrOrder: string[];
  seo: { title: string; description: string; ogImage: string };
  createdAt: string;
  updatedAt: string;
};

export type MediaAsset = {
  id: string;
  filename: string;
  path: string;
  mime: string;
  size: number;
  alt: string;
  createdAt: string;
  createdBy: string | null;
};

export type EnquiryRecord = {
  id: string;
  name: string;
  email: string;
  message: string;
  source: string;
  status: "new" | "read" | "archived";
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type SubscriberRecord = {
  id: string;
  email: string;
  status: "subscribed" | "unsubscribed";
  source: string;
  consentAt: string;
  createdAt: string;
};
