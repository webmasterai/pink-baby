/**
 * Public storefront origin for absolute links (shares, sitemaps, WhatsApp).
 * Must be identical on server and client — never read window.location here
 * (that caused ProductShare / ProductActions hydration mismatches).
 *
 * Matches app/layout.tsx metadataBase fallback when env is unset.
 */
const FALLBACK_ORIGIN = "http://localhost:3000";

export function getPublicSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  return FALLBACK_ORIGIN;
}

/**
 * Canonical public PDP URL for a product slug.
 * Absolute, no query/hash, and never attaches filters, tracking, or baby-age params.
 */
export function buildPublicProductUrl(productSlug: string): string {
  const slug = productSlug.trim().replace(/^\/+|\/+$/g, "");
  if (!slug) return "";
  const origin = getPublicSiteOrigin().replace(/\/$/, "");
  const safePath = `/product/${slug
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/")}`;
  return `${origin}${safePath}`;
}

export function buildWhatsAppShareHref(input: {
  title: string;
  url: string;
}): string {
  const text = `${input.title.trim()}\n${input.url.trim()}`.trim();
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildFacebookShareHref(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}
