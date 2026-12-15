"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { useCart } from "@/components/cart/CartContext";
import { CartTotalLabel } from "@/components/cart/CartTotalLabel";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import { categories } from "@/content/categories";
import {
  IconBag,
  IconClose,
  IconHeart,
  IconMenu,
  IconSearch,
  IconUser,
} from "@/components/icons";
import { MOTION } from "@/lib/motion";
import { isSaleNavHref } from "@/lib/nav-sale";
import type { HeaderCmsPayload, NavCmsPayload, NavItem } from "@/lib/cms/types";

type NavLink = {
  id: string;
  name: string;
  href: string;
  children?: { id: string; name: string; href: string }[];
};

function fallbackNavLinks(): NavLink[] {
  return categories.map((c) => ({
    id: c.slug,
    name: c.name,
    href: c.href,
    children: (c.children || []).map((child) => ({
      id: child.slug,
      name: child.name,
      href: child.href,
    })),
  }));
}

function fromCmsNav(nav: NavCmsPayload | null | undefined): NavLink[] {
  const items = (nav?.items || []).filter((item) => item.visible !== false);
  if (!items.length) return fallbackNavLinks();
  return items.map((item: NavItem) => ({
    id: item.id,
    name: item.label,
    href: item.href,
    children: (item.children || [])
      .filter((child) => child.visible !== false)
      .map((child) => ({
        id: child.id,
        name: child.label,
        href: child.href,
      })),
  }));
}

type HeaderChromeProps = {
  logoSrc?: string;
  logoAlt?: string;
  logoMaxHeightPx?: number;
  showSearch?: boolean;
  showWishlist?: boolean;
  showAccount?: boolean;
  searchPlaceholder?: string;
  accountLabel?: string;
  wishlistLabel?: string;
  cartLabel?: string;
  saleBadgeLabel?: string;
  saleBadgeVisible?: boolean;
  saleHref?: string;
  nav?: NavCmsPayload | null;
  header?: HeaderCmsPayload | null;
};

export function Header({
  logoSrc,
  logoAlt,
  logoMaxHeightPx,
  showSearch = true,
  showWishlist = true,
  showAccount = true,
  searchPlaceholder = "Search by name or SKU",
  accountLabel = "Account",
  wishlistLabel = "Wishlist",
  cartLabel = "",
  saleBadgeLabel = "HOT",
  saleBadgeVisible = true,
  saleHref = "/sale",
  nav,
  header,
}: HeaderChromeProps = {}) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { count: cartCount, lastAdded, openDrawer } = useCart();
  const { count: wishCount } = useWishlist();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const [cartBadgePulse, setCartBadgePulse] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const lastAddedKey = lastAdded
    ? `${lastAdded.productId}::${lastAdded.variantKey || ""}::${lastAdded.buyerBabyAge?.kind || ""}`
    : "";

  const h = header;
  const resolvedShowSearch = h ? h.showSearch !== false : showSearch;
  const resolvedShowWishlist = h ? h.showWishlist !== false : showWishlist;
  const resolvedShowAccount = h ? h.showAccount !== false : showAccount;
  const resolvedPlaceholder =
    h?.searchPlaceholder?.trim() || searchPlaceholder;
  const resolvedAccount = h?.accountLabel?.trim() || accountLabel;
  const resolvedWishlist = h?.wishlistLabel?.trim() || wishlistLabel;
  const resolvedCartLabel = (h?.cartLabel ?? cartLabel).trim();
  const resolvedSaleBadge = h?.saleBadgeLabel?.trim() || saleBadgeLabel;
  const resolvedSaleVisible =
    h?.saleBadgeVisible !== undefined ? h.saleBadgeVisible !== false : saleBadgeVisible;
  const resolvedSaleHref = h?.saleHref?.trim() || saleHref;
  const resolvedLogoHeight = h?.logoMaxHeightPx ?? logoMaxHeightPx;

  const navLinks = useMemo(() => {
    const base = fromCmsNav(nav);
    if (base.some((item) => item.href === "/")) return base;
    return [{ id: "home", name: "Home", href: "/" }, ...base];
  }, [nav]);

  function isNavActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }
  const saleNavId = useMemo(() => {
    const hit = navLinks.find((link) =>
      isSaleNavHref(link.href, resolvedSaleHref),
    );
    return hit?.id ?? null;
  }, [navLinks, resolvedSaleHref]);
  const showExtraSaleLink = saleNavId == null;

  useEffect(() => {
    if (!lastAddedKey) return;
    setCartBadgePulse(true);
    const t = window.setTimeout(() => setCartBadgePulse(false), MOTION.badge);
    return () => window.clearTimeout(t);
  }, [lastAddedKey]);

  function openMenu() {
    setMobileOpen(true);
    dialogRef.current?.showModal();
  }

  function closeMenu() {
    setMobileOpen(false);
    setMobileExpanded(null);
    if (dialogRef.current?.open) dialogRef.current.close();
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    closeMenu();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="border-b border-pb-border bg-white">
      <div className="pb-container">
        <div className="flex items-center gap-3 py-3 md:gap-5 md:py-4">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-pb-charcoal md:hidden"
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            onClick={openMenu}
          >
            <IconMenu className="h-6 w-6" />
          </button>

          <BrandLogo
            priority
            className="shrink-0"
            src={logoSrc}
            alt={logoAlt}
            maxHeightPx={resolvedLogoHeight}
          />

          {resolvedShowSearch ? (
            <form
              onSubmit={onSearch}
              className="mx-auto hidden min-w-0 flex-1 max-w-3xl md:flex"
              role="search"
            >
              <label htmlFor="header-search" className="sr-only">
                Search products
              </label>
              <div className="flex w-full overflow-hidden rounded-full border border-pb-border bg-white">
                <span
                  className="flex items-center pl-4 text-pb-muted"
                  aria-hidden="true"
                >
                  <IconSearch className="h-4 w-4" />
                </span>
                <input
                  id="header-search"
                  type="search"
                  name="q"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={resolvedPlaceholder}
                  className="min-w-0 flex-1 border-0 bg-transparent px-3 py-3 text-[0.95rem] text-pb-charcoal outline-none"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="bg-pb-pink px-6 text-[0.95rem] font-bold text-white hover:bg-pb-pink-dark"
                >
                  Search
                </button>
              </div>
            </form>
          ) : (
            <div className="mx-auto hidden min-w-0 flex-1 md:block" />
          )}

          <nav
            aria-label="Account"
            className="ml-auto flex items-center gap-1 sm:gap-3"
          >
            {resolvedShowAccount ? (
              <Link
                href="/account"
                className="hidden flex-col items-center gap-0.5 px-1 text-xs font-medium text-pb-charcoal sm:flex"
              >
                <IconUser className="h-5 w-5" />
                <span>{resolvedAccount}</span>
              </Link>
            ) : null}
            {resolvedShowWishlist ? (
              <Link
                href="/wishlist"
                className="relative flex flex-col items-center gap-0.5 px-1 text-xs font-medium text-pb-charcoal"
              >
                <IconHeart className="h-5 w-5" />
                <span className="hidden sm:inline">{resolvedWishlist}</span>
                {wishCount > 0 ? (
                  <span className="absolute -right-0.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-pb-pink px-1 text-[10px] font-bold text-white">
                    {wishCount}
                  </span>
                ) : null}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={openDrawer}
              className="relative flex flex-col items-center gap-0.5 px-1 text-xs font-medium text-pb-charcoal"
              aria-label={`Open cart, ${cartCount} items`}
            >
              <IconBag className="h-5 w-5" />
              <span>
                {resolvedCartLabel ? resolvedCartLabel : <CartTotalLabel />}
              </span>
              <span
                className={`pb-cart-badge absolute -right-0.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white${
                  cartBadgePulse ? " is-pulse" : ""
                }`}
              >
                {cartCount}
              </span>
            </button>
          </nav>
        </div>

        <nav
          aria-label="Primary"
          className="hidden items-center justify-center gap-6 border-t border-pb-border/70 py-3.5 text-base font-semibold text-pb-charcoal lg:gap-8 md:flex"
        >
          {navLinks.map((link) => {
            const hasChildren = (link.children?.length || 0) > 0;
            const isSale = link.id === saleNavId;
            const active = isNavActive(link.href);
            return (
              <div
                key={link.id}
                className="relative"
                onMouseEnter={() => hasChildren && setOpenDropdown(link.id)}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    isSale
                      ? "relative inline-flex flex-col items-center pt-3 text-pb-pink hover:text-pb-pink-dark"
                      : `inline-flex items-center gap-1 hover:text-pb-pink ${active ? "text-pb-pink" : ""}`
                  }
                  aria-expanded={
                    hasChildren ? openDropdown === link.id : undefined
                  }
                  aria-haspopup={hasChildren ? "menu" : undefined}
                  onFocus={() => hasChildren && setOpenDropdown(link.id)}
                >
                  {isSale && resolvedSaleVisible && resolvedSaleBadge ? (
                    <span className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-pb-pink px-1.5 py-[1px] text-[9px] font-bold leading-none tracking-wide text-white">
                      {resolvedSaleBadge}
                    </span>
                  ) : null}
                  {link.name}
                  {hasChildren && !isSale ? (
                    <span
                      aria-hidden="true"
                      className="text-[0.65rem] text-pb-muted"
                    >
                      ▾
                    </span>
                  ) : null}
                </Link>
                {hasChildren ? (
                  <ul
                    role="menu"
                    className={`pb-nav-dropdown absolute left-1/2 top-full z-30 min-w-[220px] rounded-2xl border border-pb-border bg-white py-2 shadow-lg ${
                      openDropdown === link.id ? "is-open" : ""
                    }`}
                  >
                    {link.children!.map((child) => (
                      <li key={child.id} role="none">
                        <Link
                          role="menuitem"
                          href={child.href}
                          tabIndex={openDropdown === link.id ? 0 : -1}
                          className="block px-4 py-2 text-sm font-semibold text-pb-charcoal hover:bg-pb-blush/40 hover:text-pb-pink"
                          onClick={() => setOpenDropdown(null)}
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
          {showExtraSaleLink ? (
            <Link
              href={resolvedSaleHref}
              className="relative inline-flex flex-col items-center pt-3 text-pb-pink hover:text-pb-pink-dark"
            >
              {resolvedSaleVisible && resolvedSaleBadge ? (
                <span className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-pb-pink px-1.5 py-[1px] text-[9px] font-bold leading-none tracking-wide text-white">
                  {resolvedSaleBadge}
                </span>
              ) : null}
              Sale
            </Link>
          ) : null}
        </nav>
      </div>

      <dialog
        ref={dialogRef}
        className="pb-dialog-motion m-0 h-full max-h-none w-full max-w-none border-0 bg-white p-0 text-pb-charcoal backdrop:bg-black/40"
        aria-labelledby={titleId}
        onClose={() => setMobileOpen(false)}
      >
        <div className="flex items-center justify-between border-b border-pb-border px-4 py-3">
          <h2 id={titleId} className="font-display text-lg font-bold">
            Menu
          </h2>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            <IconClose className="h-6 w-6" />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          <form onSubmit={onSearch} role="search" className="flex gap-2">
            <label htmlFor="mobile-search" className="sr-only">
              Search products
            </label>
            <div className="relative flex-1">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" />
              <input
                id="mobile-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={resolvedPlaceholder}
                className="pb-input pl-9"
              />
            </div>
            <button type="submit" className="pb-btn pb-btn-primary px-4">
              Search
            </button>
          </form>
          <ul className="space-y-1">
            {navLinks.map((link) => {
              const hasChildren = (link.children?.length || 0) > 0;
              const expanded = mobileExpanded === link.id;
              const isSale = link.id === saleNavId;
              const active = isNavActive(link.href);
              return (
                <li key={link.id}>
                  <div className="flex items-center gap-1">
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        isSale
                          ? `flex flex-1 items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold text-pb-pink ${active ? "bg-pb-blush/50" : ""}`
                          : `block flex-1 rounded-xl px-3 py-3 text-base font-semibold ${active ? "bg-pb-blush/50 text-pb-pink" : ""}`
                      }
                      onClick={closeMenu}
                    >
                      {isSale && resolvedSaleVisible && resolvedSaleBadge ? (
                        <span className="rounded-full bg-pb-pink px-1.5 py-[2px] text-[9px] font-bold leading-none tracking-wide text-white">
                          {resolvedSaleBadge}
                        </span>
                      ) : null}
                      {link.name}
                    </Link>
                    {hasChildren ? (
                      <button
                        type="button"
                        className="rounded-xl px-3 py-3 text-sm font-semibold text-pb-muted"
                        aria-expanded={expanded}
                        onClick={() =>
                          setMobileExpanded(expanded ? null : link.id)
                        }
                      >
                        {expanded ? "−" : "+"}
                      </button>
                    ) : null}
                  </div>
                  {hasChildren && expanded ? (
                    <ul className="mb-2 ml-3 space-y-1 border-l border-pb-border pl-3">
                      {link.children!.map((child) => (
                        <li key={child.id}>
                          <Link
                            href={child.href}
                            className="block rounded-lg px-2 py-2 text-sm font-medium"
                            onClick={closeMenu}
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
            {showExtraSaleLink ? (
              <li>
                <Link
                  href={resolvedSaleHref}
                  className="flex items-center gap-2 rounded-xl px-3 py-3 text-base font-semibold text-pb-pink"
                  onClick={closeMenu}
                >
                  {resolvedSaleVisible && resolvedSaleBadge ? (
                    <span className="rounded-full bg-pb-pink px-1.5 py-[2px] text-[9px] font-bold leading-none tracking-wide text-white">
                      {resolvedSaleBadge}
                    </span>
                  ) : null}
                  Sale
                </Link>
              </li>
            ) : null}
            <li>
              <Link
                href="/account"
                className="block rounded-xl px-3 py-3 text-base font-semibold"
                onClick={closeMenu}
              >
                {resolvedAccount}
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="block rounded-xl px-3 py-3 text-base font-semibold"
                onClick={closeMenu}
              >
                Contact
              </Link>
            </li>
          </ul>
        </div>
      </dialog>
    </header>
  );
}
