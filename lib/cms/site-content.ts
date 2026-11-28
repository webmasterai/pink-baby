import { siteConfig } from "@/content/site";
import {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  normalizeHeaderChromeBackground,
} from "@/lib/cms/header-chrome";
import { normalizeHomePayload } from "@/lib/cms/home-normalize";
import { getPublishedPayload, getEditablePayload } from "@/lib/cms/documents";
import { ensureCmsReady } from "@/lib/cms/runtime";
import type {
  FooterCmsPayload,
  HeaderCmsPayload,
  HomeCmsPayload,
  NavCmsPayload,
  PageCmsPayload,
  SiteCmsPayload,
} from "@/lib/cms/types";

export type { HeaderCmsPayload };
export {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  normalizeHeaderChromeBackground,
} from "@/lib/cms/header-chrome";

function isStaticBuild() {
  return process.env.NEXT_PHASE === "phase-production-build";
}

function ready() {
  if (isStaticBuild()) return;
  try {
    ensureCmsReady();
  } catch {
    // fall back to static content
  }
}

function fallbackSite(): SiteCmsPayload {
  return {
    name: siteConfig.name,
    legalName: siteConfig.legalName,
    tagline: siteConfig.tagline,
    description: siteConfig.description,
    announcement: siteConfig.announcement,
    announcementVisible: true,
    logos: { primary: "/images/logo.png", favicon: "/images/favicon-32.png" },
    contact: {
      addressLines: [...siteConfig.contact.addressLines],
      whatsapp: { ...siteConfig.contact.whatsapp },
      call: { ...siteConfig.contact.call },
      phones: siteConfig.contact.phones.map((p) => ({ ...p })),
      email: siteConfig.contact.email,
      emailHref: siteConfig.contact.emailHref,
    },
    social: { ...siteConfig.social },
  };
}

export function getSiteContent(opts?: { preview?: boolean }): SiteCmsPayload {
  if (isStaticBuild() && !opts?.preview) return fallbackSite();
  ready();
  try {
    const fromCms = opts?.preview
      ? getEditablePayload<SiteCmsPayload>("site")
      : getPublishedPayload<SiteCmsPayload>("site");
    if (fromCms) return fromCms;
  } catch {
    // locked DB during parallel workers, etc.
  }
  return fallbackSite();
}

export { normalizeHomePayload } from "@/lib/cms/home-normalize";

function fallbackHome(): HomeCmsPayload {
  return normalizeHomePayload({});
}

export function getHomeContent(opts?: { preview?: boolean }): HomeCmsPayload {
  if (isStaticBuild() && !opts?.preview) return fallbackHome();
  ready();
  try {
    const fromCms = opts?.preview
      ? getEditablePayload<HomeCmsPayload>("home")
      : getPublishedPayload<HomeCmsPayload>("home");
    if (fromCms) return normalizeHomePayload(fromCms);
  } catch {
    // ignore
  }
  return fallbackHome();
}
export function getNavContent(opts?: { preview?: boolean }): NavCmsPayload | null {
  if (isStaticBuild() && !opts?.preview) return null;
  ready();
  try {
    return opts?.preview
      ? getEditablePayload<NavCmsPayload>("nav")
      : getPublishedPayload<NavCmsPayload>("nav");
  } catch {
    return null;
  }
}

function normalizeFooterPayload(
  raw: FooterCmsPayload | null,
): FooterCmsPayload | null {
  if (!raw) return null;
  return {
    ...raw,
    blurb: String(raw.blurb || ""),
    showContact: raw.showContact !== false,
    showSocial: raw.showSocial !== false,
    copyrightText: String(raw.copyrightText || ""),
    columns: (raw.columns || []).map((col) => ({
      title: String(col.title || ""),
      visible: col.visible !== false,
      links: (col.links || []).map((link) => ({
        label: String(link.label || ""),
        href: String(link.href || "/"),
        visible: link.visible !== false,
      })),
    })),
  };
}

export function getFooterContent(opts?: { preview?: boolean }): FooterCmsPayload | null {
  if (isStaticBuild() && !opts?.preview) return null;
  ready();
  try {
    const payload = opts?.preview
      ? getEditablePayload<FooterCmsPayload>("footer")
      : getPublishedPayload<FooterCmsPayload>("footer");
    return normalizeFooterPayload(payload);
  } catch {
    return null;
  }
}

function clampLogoHeight(value: unknown): number | undefined {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(64, Math.max(32, Math.round(n)));
}

function normalizeHeaderPayload(
  raw: HeaderCmsPayload | null,
): HeaderCmsPayload | null {
  if (!raw) return null;
  return {
    ...raw,
    salesNotificationsEnabled: raw.salesNotificationsEnabled !== false,
    logoMaxHeightPx: clampLogoHeight(raw.logoMaxHeightPx) ?? 48,
    chromeBackground: normalizeHeaderChromeBackground(raw.chromeBackground),
    searchPlaceholder:
      String(raw.searchPlaceholder || "").trim() || "Search by name or SKU",
    accountLabel: String(raw.accountLabel || "").trim() || "Account",
    wishlistLabel: String(raw.wishlistLabel || "").trim() || "Wishlist",
    cartLabel: String(raw.cartLabel || "").trim() || "",
    saleBadgeLabel: String(raw.saleBadgeLabel || "").trim() || "HOT",
    saleBadgeVisible: raw.saleBadgeVisible !== false,
    saleHref: String(raw.saleHref || "").trim() || "/sale",
  };
}

export function getHeaderContent(opts?: { preview?: boolean }): HeaderCmsPayload | null {
  if (isStaticBuild() && !opts?.preview) return null;
  ready();
  try {
    const payload = opts?.preview
      ? getEditablePayload<HeaderCmsPayload>("header")
      : getPublishedPayload<HeaderCmsPayload>("header");
    return normalizeHeaderPayload(payload);
  } catch {
    return null;
  }
}

export function getPageContent(
  key: string,
  opts?: { preview?: boolean },
): PageCmsPayload | null {
  if (isStaticBuild() && !opts?.preview) return null;
  ready();
  const docKey = key.startsWith("page:") ? key : `page:${key}`;
  try {
    return opts?.preview
      ? getEditablePayload<PageCmsPayload>(docKey)
      : getPublishedPayload<PageCmsPayload>(docKey);
  } catch {
    return null;
  }
}
