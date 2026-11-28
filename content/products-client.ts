/**
 * Client-safe product helpers backed by the imported catalog snapshot.
 * Do not import lib/db or CMS modules here.
 */
import {
  catalogProducts,
  getCatalogProductById,
  getCatalogProductBySlug,
  getCatalogProductsByCategory,
  getFeaturedCatalogProducts,
  searchCatalogProducts,
  type CatalogProduct,
} from "@/content/catalog";
import {
  resolveProductAgeSuitability,
  type AgeSuitability,
} from "@/lib/baby-age";
import type { LinkedOptionGroup } from "@/lib/commerce/linked-options";
import type { SizeVariation } from "@/lib/commerce/size-variations";
import { toSafePlainText } from "@/lib/sanitize-html";

export type Product = {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  categorySlugs: string[];
  image: string;
  imageAlt: string;
  images: { src: string; alt: string }[];
  shortDescription: string;
  description: string;
  /** Optional CMS-authored highlights; otherwise derived from description. */
  highlights?: string[];
  /** Verified age suitability (CMS fields or extracted manufacturer markings). */
  ageSuitability: AgeSuitability;
  ageMinMonths?: number | null;
  ageMaxMonths?: number | null;
  ageAllAges?: boolean;
  ageReviewed?: boolean;
  featured: boolean;
  available: boolean;
  sku: string | null;
  sourceUrl: string;
  pricing: CatalogProduct["pricing"];
  attributes: CatalogProduct["attributes"];
  stockStatus: string;
  /** Empty = simple product. Catalog snapshot always empty until CMS edits. */
  sizeVariations: SizeVariation[];
  /** Cross-product capacity/colour/flow links to sibling product URLs. */
  linkedOptionGroups?: LinkedOptionGroup[];
  /**
   * When false/omitted, colour linked options are CMS-only and must not appear
   * on PDP, Quick View, or cards.
   */
  colourVariationsEnabled?: boolean;
  /** Explicit PDP related IDs (CMS). Empty when unset — not category-inferred. */
  relatedProductIds?: string[];
  /** Explicit cart upsell alternatives (CMS). Empty when unset. */
  upsellProductIds?: string[];
  /** Explicit cart cross-sell complements (CMS). Empty when unset. */
  crossSellProductIds?: string[];
  /** Simple-product tracked stock; null = untracked. */
  stockQuantity?: number | null;
  /** Explicit CMS New Arrivals flag (never inferred from updatedAt). */
  isNewArrival?: boolean;
  /** Arrival calendar date YYYY-MM-DD (store timezone). */
  arrivalDate?: string | null;
  /**
   * First publication timestamp (ISO). Stable across edits/unpublish/republish.
   * Catalog fallback uses importedAt.
   */
  firstPublishedAt?: string | null;
  /** Optional sale schedule (YYYY-MM-DD or ISO); storefront resolves without mutating. */
  saleStartsAt?: string | null;
  saleEndsAt?: string | null;
  importedAt: string;
};

function toProduct(p: CatalogProduct): Product {
  const ageSuitability = resolveProductAgeSuitability({
    name: p.name,
    shortDescription: p.shortDescription,
    description: p.description,
  });
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    categorySlug: p.primaryCategorySlug || p.categorySlugs[0] || "accessories",
    categorySlugs: p.categorySlugs,
    image: p.image,
    imageAlt: p.imageAlt,
    images: p.images.map((i) => ({ src: i.src, alt: i.alt })),
    shortDescription: toSafePlainText(p.shortDescription || "", 2_000),
    description: toSafePlainText(
      p.description || p.shortDescription || "",
      20_000,
    ),
    ageSuitability,
    featured: p.featured,
    available: p.available,
    sku: p.sku,
    sourceUrl: p.sourceUrl,
    pricing: p.pricing,
    attributes: p.attributes,
    stockStatus: p.stockStatus,
    sizeVariations: [],
    linkedOptionGroups: [],
    colourVariationsEnabled: false,
    relatedProductIds: [],
    upsellProductIds: [],
    crossSellProductIds: [],
    stockQuantity: null,
    isNewArrival: false,
    arrivalDate: null,
    firstPublishedAt: p.importedAt || null,
    importedAt: p.importedAt,
  };
}

export function getAllProducts(): Product[] {
  return catalogProducts.map(toProduct);
}

export function getFeaturedProducts(): Product[] {
  return getFeaturedCatalogProducts().map(toProduct);
}

export function getProductBySlug(slug: string): Product | undefined {
  const p = getCatalogProductBySlug(slug);
  return p ? toProduct(p) : undefined;
}

export function getProductById(id: string): Product | undefined {
  const p = getCatalogProductById(id);
  return p ? toProduct(p) : undefined;
}

export function getProductsByCategory(categorySlug: string): Product[] {
  return getCatalogProductsByCategory(categorySlug).map(toProduct);
}

export function searchProducts(query: string): Product[] {
  return searchCatalogProducts(query).map(toProduct);
}
