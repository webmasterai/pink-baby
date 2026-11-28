"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useCart, cartLineKey } from "@/components/cart/CartContext";
import { MOTION } from "@/lib/motion";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatPkr } from "@/content/catalog";
import {
  findSizeVariation,
  isVariationPurchasable,
  parseSizeVariantKey,
  productHasSizeVariations,
  sizeVariantKey,
} from "@/lib/commerce/size-variations";
import { resolveCartProduct, snapshotFromProduct } from "@/lib/cart-product";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";
import {
  formatBuyerBabyAgeLabel,
  type CartBuyerBabyAge,
} from "@/lib/cart-buyer-age";
import {
  maxPurchasableQty,
  resolveCrossSellsForCart,
  resolveUpsellsForLine,
  type CartRecCatalogProduct,
} from "@/lib/commerce/cart-recommendations";
import type { Product } from "@/content/products-client";

type CartViewProps = {
  title?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  /** Shipping flat PKR when configured; null = to be confirmed. */
  shippingPkr?: number | null;
  shippingConfigured?: boolean;
  /** Server-built catalog for CMS upsell/cross-sell IDs. */
  recommendationCatalog?: CartRecCatalogProduct[];
};

function toRecProduct(product: Product): CartRecCatalogProduct {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    image: product.image,
    imageAlt: product.imageAlt,
    available: product.available,
    sku: product.sku,
    pricing: product.pricing,
    sizeVariations: product.sizeVariations || [],
    linkedOptionGroups: product.linkedOptionGroups || [],
    categorySlugs: product.categorySlugs || [],
    ageSuitability: product.ageSuitability,
    stockQuantity: product.stockQuantity ?? null,
    attributes: product.attributes || [],
    upsellProductIds: product.upsellProductIds || [],
    crossSellProductIds: product.crossSellProductIds || [],
  };
}

function formatDelta(delta: number | null): string | null {
  if (delta == null || !Number.isFinite(delta)) return null;
  if (delta === 0) return "Same price";
  if (delta > 0) return `+${formatPkr(delta)}`;
  return formatPkr(delta);
}

/** Soften ALL-CAPS catalog names for readable cart typography. */
function displayProductName(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, "");
  if (letters.length < 4) return name;
  const upper = letters.replace(/[^A-Z]/g, "").length;
  if (upper / letters.length < 0.65) return name;
  return name
    .toLowerCase()
    .replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
}

export function CartView({
  title,
  description,
  actionLabel,
  actionHref,
  shippingPkr = null,
  shippingConfigured = false,
  recommendationCatalog = [],
}: CartViewProps = {}) {
  const router = useRouter();
  const {
    items,
    ready,
    count,
    updateQuantity,
    removeItem,
    clear,
    addItem,
    replaceLine,
  } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);
  const [replaceBusyKey, setReplaceBusyKey] = useState<string | null>(null);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [pendingReplace, setPendingReplace] = useState<{
    lineKey: string;
    fromProductId: string;
    fromVariantKey?: string;
    fromBuyerAge: CartBuyerBabyAge | undefined;
    quantity: number;
    candidate: CartRecCatalogProduct;
  } | null>(null);
  const [replaceSizeId, setReplaceSizeId] = useState("");
  const [addBusyId, setAddBusyId] = useState<string | null>(null);
  const [exitingKeys, setExitingKeys] = useState<Set<string>>(() => new Set());
  const discountRules = useDiscountRules();

  const catalogById = useMemo(() => {
    const map = new Map<string, CartRecCatalogProduct>();
    for (const p of recommendationCatalog) map.set(p.id, p);
    return map;
  }, [recommendationCatalog]);

  const catalogBySlug = useMemo(() => {
    const map = new Map<string, CartRecCatalogProduct>();
    for (const p of recommendationCatalog) {
      const slug = (p.slug || "").toLowerCase();
      if (slug) map.set(slug, p);
    }
    return map;
  }, [recommendationCatalog]);

  const lines = useMemo(() => {
    return items
      .map((item) => {
        const product = resolveCartProduct(item, discountRules);
        if (!product) return null;
        const catalog =
          catalogById.get(item.productId) ||
          catalogBySlug.get((product.slug || "").toLowerCase()) ||
          (item.snapshot?.slug
            ? catalogBySlug.get(item.snapshot.slug.toLowerCase())
            : undefined);
        // Keep cart line product.id for mutations; overlay CMS relation fields.
        const merged: Product = catalog
          ? {
              ...product,
              slug: catalog.slug || product.slug,
              upsellProductIds: catalog.upsellProductIds || [],
              crossSellProductIds: catalog.crossSellProductIds || [],
              linkedOptionGroups:
                catalog.linkedOptionGroups || product.linkedOptionGroups || [],
              categorySlugs:
                catalog.categorySlugs?.length
                  ? catalog.categorySlugs
                  : product.categorySlugs,
              ageSuitability: catalog.ageSuitability || product.ageSuitability,
              stockQuantity:
                catalog.stockQuantity !== undefined
                  ? catalog.stockQuantity
                  : product.stockQuantity,
              sizeVariations:
                catalog.sizeVariations?.length
                  ? catalog.sizeVariations
                  : product.sizeVariations,
              attributes: catalog.attributes?.length
                ? catalog.attributes
                : product.attributes,
              image: catalog.image || product.image,
              imageAlt: catalog.imageAlt || product.imageAlt,
              pricing: catalog.pricing || product.pricing,
              available: catalog.available,
              sku: catalog.sku ?? product.sku,
            }
          : product;
        return {
          item,
          product: merged,
          catalogId: catalog?.id || product.id,
        };
      })
      .filter((line): line is NonNullable<typeof line> => line !== null);
  }, [items, catalogById, catalogBySlug, discountRules]);

  const missing = items.length - lines.length;

  const subtotal = lines.reduce((sum, { item, product }) => {
    const unit = product.pricing?.price;
    if (unit == null) return sum;
    return sum + unit * item.quantity;
  }, 0);

  const discountTotal = lines.reduce((sum, { item, product }) => {
    const pricing = product.pricing;
    if (
      !pricing?.onSale ||
      pricing.regularPrice == null ||
      pricing.price == null
    ) {
      return sum;
    }
    const unitSave = pricing.regularPrice - pricing.price;
    if (unitSave <= 0) return sum;
    return sum + unitSave * item.quantity;
  }, 0);

  const hasPriced = lines.some(({ product }) => product.pricing?.price != null);

  function requestRemoveLine(
    productId: string,
    variantKey: string | undefined,
    buyerBabyAge: CartBuyerBabyAge | undefined,
  ) {
    const key = cartLineKey({ productId, variantKey, buyerBabyAge });
    if (exitingKeys.has(key)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      removeItem(productId, variantKey, buyerBabyAge);
      return;
    }
    setExitingKeys((prev) => new Set(prev).add(key));
    window.setTimeout(() => {
      removeItem(productId, variantKey, buyerBabyAge);
      setExitingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }, MOTION.cartExit);
  }

  const cartProductIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of lines) {
      ids.add(l.item.productId);
      ids.add(l.product.id);
      ids.add(l.catalogId);
    }
    return ids;
  }, [lines]);

  const lineContexts = useMemo(
    () =>
      lines.map(({ item, product, catalogId }) => ({
        productId: catalogId,
        product: toRecProduct({ ...product, id: catalogId }),
        buyerBabyAge: item.buyerBabyAge,
      })),
    [lines],
  );

  const upsellsByLine = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveUpsellsForLine>>();
    for (const line of lines) {
      const key = cartLineKey(line.item);
      map.set(
        key,
        resolveUpsellsForLine(
          {
            productId: line.catalogId,
            product: toRecProduct({
              ...line.product,
              id: line.catalogId,
            }),
            buyerBabyAge: line.item.buyerBabyAge,
          },
          catalogById,
          cartProductIds,
        ),
      );
    }
    return map;
  }, [lines, catalogById, cartProductIds]);

  const crossSells = useMemo(
    () => resolveCrossSellsForCart(lineContexts, catalogById, 4),
    [lineContexts, catalogById],
  );

  if (!ready) {
    return <p className="text-sm text-pb-muted">Loading cart…</p>;
  }

  if (items.length === 0) {
    return (
      <div className="pb-cart-shell">
        <div className="rounded-[1.25rem] border border-pb-border bg-white p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] md:p-8">
          <EmptyState
            title={title || "Your cart is empty"}
            description={
              description ||
              "Browse everyday favourites and add products when you are ready."
            }
            actionHref={actionHref || "/"}
            actionLabel={actionLabel || "Shop essentials"}
          />
        </div>
      </div>
    );
  }

  function openReplaceConfirm(
    lineKey: string,
    item: (typeof lines)[number]["item"],
    candidate: CartRecCatalogProduct,
  ) {
    setReplaceError(null);
    setReplaceSizeId("");
    setPendingReplace({
      lineKey,
      fromProductId: item.productId,
      fromVariantKey: item.variantKey,
      fromBuyerAge: item.buyerBabyAge,
      quantity: item.quantity,
      candidate,
    });
  }

  function cancelReplace() {
    setPendingReplace(null);
    setReplaceSizeId("");
    setReplaceError(null);
  }

  function confirmReplace() {
    if (!pendingReplace) return;
    const { candidate, quantity, fromProductId, fromVariantKey, fromBuyerAge } =
      pendingReplace;
    const needsSize = productHasSizeVariations(candidate.sizeVariations);
    let variantKey: string | undefined;
    if (needsSize) {
      if (!replaceSizeId) {
        setReplaceError("Select an available size before replacing.");
        return;
      }
      const variation = findSizeVariation(candidate.sizeVariations, replaceSizeId);
      if (!variation || !isVariationPurchasable(variation)) {
        setReplaceError("That size is not available.");
        return;
      }
      const max = maxPurchasableQty(candidate, replaceSizeId);
      if (max < 1) {
        setReplaceError("That option is out of stock.");
        return;
      }
      if (quantity > max) {
        setReplaceError(`Only ${max} in stock for that size.`);
        return;
      }
      variantKey = sizeVariantKey(replaceSizeId);
    } else {
      const max = maxPurchasableQty(candidate);
      if (max < 1) {
        setReplaceError("This product is out of stock.");
        return;
      }
      if (quantity > max) {
        setReplaceError(`Only ${max} in stock.`);
        return;
      }
    }

    // Build a Product-shaped object for snapshot (minimal fields).
    const snapProduct: Product = {
      id: candidate.id,
      slug: candidate.slug,
      name: candidate.name,
      categorySlug: candidate.categorySlugs[0] || "accessories",
      categorySlugs: candidate.categorySlugs,
      image: candidate.image,
      imageAlt: candidate.imageAlt,
      images: [{ src: candidate.image, alt: candidate.imageAlt }],
      shortDescription: "",
      description: "",
      ageSuitability: candidate.ageSuitability,
      featured: false,
      available: candidate.available,
      sku: candidate.sku,
      sourceUrl: "",
      pricing: candidate.pricing,
      attributes: candidate.attributes || [],
      stockStatus: candidate.available ? "instock" : "outofstock",
      sizeVariations: candidate.sizeVariations || [],
      linkedOptionGroups: candidate.linkedOptionGroups || [],
      stockQuantity: candidate.stockQuantity,
      importedAt: "",
    };

    setReplaceBusyKey(pendingReplace.lineKey);
    const result = replaceLine({
      from: {
        productId: fromProductId,
        variantKey: fromVariantKey,
        buyerBabyAge: fromBuyerAge,
      },
      to: {
        productId: candidate.id,
        quantity,
        variantKey,
        buyerBabyAge: fromBuyerAge,
        snapshot: snapshotFromProduct(snapProduct),
      },
    });
    setReplaceBusyKey(null);
    if (!result.ok) {
      setReplaceError(result.error || "Could not replace this item.");
      return;
    }
    cancelReplace();
  }

  function onCrossSellAdd(product: CartRecCatalogProduct, sourceLine: (typeof lines)[number] | undefined) {
    const needsOptions =
      productHasSizeVariations(product.sizeVariations) ||
      (product.attributes || []).some((a) => a.terms.length > 0);
    if (needsOptions) {
      router.push(`/product/${product.slug}`);
      return;
    }
    const age = sourceLine?.item.buyerBabyAge;
    if (!age) {
      router.push(`/product/${product.slug}`);
      return;
    }
    const max = maxPurchasableQty(product);
    if (max < 1) return;
    setAddBusyId(product.id);
    const snapProduct: Product = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      categorySlug: product.categorySlugs[0] || "accessories",
      categorySlugs: product.categorySlugs,
      image: product.image,
      imageAlt: product.imageAlt,
      images: [{ src: product.image, alt: product.imageAlt }],
      shortDescription: "",
      description: "",
      ageSuitability: product.ageSuitability,
      featured: false,
      available: product.available,
      sku: product.sku,
      sourceUrl: "",
      pricing: product.pricing,
      attributes: product.attributes || [],
      stockStatus: product.available ? "instock" : "outofstock",
      sizeVariations: product.sizeVariations || [],
      stockQuantity: product.stockQuantity,
      importedAt: "",
    };
    addItem(product.id, 1, undefined, snapshotFromProduct(snapProduct), age);
    setAddBusyId(null);
  }

  const productCount = lines.length;
  const shippingKnown = shippingConfigured && shippingPkr != null;

  return (
    <div className="pb-cart-shell space-y-6 md:space-y-8">
      {missing > 0 ? (
        <p className="rounded-xl bg-pb-blush px-4 py-3 text-sm" role="status">
          {missing} saved item(s) are no longer available and were skipped.
        </p>
      ) : null}

      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0 text-left">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-pb-charcoal md:text-[1.875rem]">
            Your Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-pb-muted">
            <span className="font-semibold text-pb-charcoal">{productCount}</span>{" "}
            product{productCount === 1 ? "" : "s"}
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-pb-charcoal">{count}</span>{" "}
            item{count === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          href="/"
          className="text-sm font-semibold text-pb-pink hover:text-pb-pink-dark"
        >
          ← Continue shopping
        </Link>
      </header>

      <div className="pb-cart-layout">
        <div className="pb-cart-items">
          <ul>
            {lines.map(({ item, product }) => {
              const unit = product.pricing?.price ?? null;
              const regular =
                product.pricing?.onSale && product.pricing.regularPrice != null
                  ? product.pricing.regularPrice
                  : null;
              const lineTotal = unit != null ? unit * item.quantity : null;
              const key = cartLineKey(item);
              const variationId = parseSizeVariantKey(item.variantKey);
              const size = variationId
                ? findSizeVariation(product.sizeVariations, variationId)
                : null;
              const maxQty = maxPurchasableQty(
                toRecProduct(product),
                variationId,
              );
              const cappedMax = Math.max(1, maxQty || 99);
              const upsells = upsellsByLine.get(key) || [];

              return (
                <li
                  key={key}
                  className={`pb-cart-line${
                    exitingKeys.has(key) ? " is-exiting" : ""
                  }`}
                >
                  <div className="pb-cart-line-top">
                    <Link
                      href={`/product/${product.slug}`}
                      className="pb-cart-line-media"
                    >
                      <Image
                        src={product.image}
                        alt={product.imageAlt}
                        fill
                        sizes="96px"
                        className="object-contain p-1.5"
                      />
                    </Link>

                    <div className="pb-cart-line-main">
                      <Link
                        href={`/product/${product.slug}`}
                        className="pb-cart-line-name hover:text-pb-pink"
                      >
                        {displayProductName(product.name)}
                      </Link>
                      <div className="pb-cart-line-meta space-y-0.5">
                        {size ? <p>Size: {size.sizeLabel}</p> : null}
                        {!size && item.variantKey ? (
                          <p>Option: {item.variantKey}</p>
                        ) : null}
                        {size?.sku || product.sku ? (
                          <p>SKU: {size?.sku || product.sku}</p>
                        ) : null}
                        {item.buyerBabyAge ? (
                          <p>
                            For: {formatBuyerBabyAgeLabel(item.buyerBabyAge)}
                          </p>
                        ) : null}
                        {!product.available ? (
                          <p className="font-semibold text-pb-charcoal">
                            Out of stock
                          </p>
                        ) : null}
                        <p>
                          {regular != null && unit != null ? (
                            <span className="mr-1.5 line-through opacity-70">
                              {formatPkr(regular)}
                            </span>
                          ) : null}
                          {formatPkr(unit) || "Price unavailable"}
                          <span> each</span>
                        </p>
                      </div>

                      {upsells.length > 0 ? (
                        <div className="mt-3 rounded-xl border border-pb-border/80 bg-[#faf8f7] px-3 py-2.5 md:hidden">
                          <p className="text-xs font-bold uppercase tracking-wide text-pb-charcoal">
                            You may prefer
                          </p>
                          <ul className="mt-2 space-y-2">
                            {upsells.map((offer) => (
                              <li
                                key={`m-${offer.product.id}`}
                                className="flex flex-wrap items-center gap-2"
                              >
                                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white">
                                  <Image
                                    src={offer.product.image}
                                    alt=""
                                    fill
                                    sizes="40px"
                                    className="object-contain p-1"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-pb-charcoal">
                                    {displayProductName(offer.product.name)}
                                  </p>
                                  <p className="text-xs text-pb-muted">
                                    {formatPkr(offer.product.pricing?.price) ||
                                      "Price on request"}
                                    {formatDelta(offer.priceDeltaPkr)
                                      ? ` · ${formatDelta(offer.priceDeltaPkr)}`
                                      : ""}
                                  </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <Link
                                    href={`/product/${offer.product.slug}`}
                                    className="rounded-full border border-pb-border bg-white px-3 py-2 text-xs font-semibold text-pb-charcoal"
                                  >
                                    View option
                                  </Link>
                                  <button
                                    type="button"
                                    className="rounded-full bg-pb-pink px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                                    disabled={replaceBusyKey === key}
                                    onClick={() =>
                                      openReplaceConfirm(
                                        key,
                                        item,
                                        offer.product,
                                      )
                                    }
                                  >
                                    Replace
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="pb-cart-line-footer">
                    <div className="pb-cart-line-actions">
                      <div
                        className="pb-cart-qty"
                        role="group"
                        aria-label={`Quantity for ${displayProductName(product.name)}`}
                      >
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={item.quantity <= 1}
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.quantity - 1,
                              item.variantKey,
                              item.buyerBabyAge,
                            )
                          }
                        >
                          −
                        </button>
                        <input
                          id={`qty-${key}`}
                          type="number"
                          min={1}
                          max={cappedMax}
                          value={item.quantity}
                          aria-label="Quantity"
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            if (!Number.isFinite(next)) return;
                            updateQuantity(
                              item.productId,
                              Math.min(cappedMax, Math.max(1, next)),
                              item.variantKey,
                              item.buyerBabyAge,
                            );
                          }}
                        />
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={item.quantity >= cappedMax}
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              Math.min(cappedMax, item.quantity + 1),
                              item.variantKey,
                              item.buyerBabyAge,
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="text-sm font-medium text-pb-muted underline-offset-2 hover:text-pb-charcoal hover:underline"
                        onClick={() =>
                          requestRemoveLine(
                            item.productId,
                            item.variantKey,
                            item.buyerBabyAge,
                          )
                        }
                        disabled={exitingKeys.has(key)}
                      >
                        Remove
                      </button>
                    </div>

                    <div className="pb-cart-line-total">
                      <p className="text-base font-bold text-pb-charcoal md:text-lg">
                        {formatPkr(lineTotal) || "—"}
                      </p>
                    </div>
                  </div>

                  {upsells.length > 0 ? (
                    <div className="hidden rounded-xl border border-pb-border/80 bg-[#faf8f7] px-3 py-2.5 md:block md:col-span-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-pb-charcoal">
                        You may prefer
                      </p>
                      <ul className="mt-2 space-y-2">
                        {upsells.map((offer) => (
                          <li
                            key={`d-${offer.product.id}`}
                            className="flex flex-wrap items-center gap-2 sm:gap-3"
                          >
                            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white">
                              <Image
                                src={offer.product.image}
                                alt=""
                                fill
                                sizes="40px"
                                className="object-contain p-1"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-pb-charcoal">
                                {displayProductName(offer.product.name)}
                              </p>
                              <p className="text-xs text-pb-muted">
                                {formatPkr(offer.product.pricing?.price) ||
                                  "Price on request"}
                                {formatDelta(offer.priceDeltaPkr)
                                  ? ` · ${formatDelta(offer.priceDeltaPkr)}`
                                  : ""}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Link
                                href={`/product/${offer.product.slug}`}
                                className="rounded-full border border-pb-border bg-white px-3 py-2 text-xs font-semibold text-pb-charcoal hover:border-pb-pink/40"
                              >
                                View option
                              </Link>
                              <button
                                type="button"
                                className="rounded-full bg-pb-pink px-3 py-2 text-xs font-semibold text-white hover:bg-pb-pink-dark disabled:opacity-60"
                                disabled={replaceBusyKey === key}
                                onClick={() =>
                                  openReplaceConfirm(key, item, offer.product)
                                }
                              >
                                Replace
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="pb-cart-summary" aria-label="Order summary">
          <div className="pb-cart-summary-head">
            <h2 className="font-display text-lg font-bold text-pb-charcoal">
              Order Summary
            </h2>
          </div>
          <div className="pb-cart-summary-body">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pb-muted">Subtotal</dt>
                <dd
                  className="pb-cart-total-value text-base font-bold text-pb-charcoal"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {hasPriced ? formatPkr(subtotal) : "—"}
                </dd>
              </div>
              {discountTotal > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pb-muted">Sale savings</dt>
                  <dd className="font-semibold text-pb-pink">
                    −{formatPkr(discountTotal)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-start justify-between gap-3 border-t border-pb-border pt-3">
                <dt className="text-pb-muted">Shipping</dt>
                <dd className="text-right font-semibold text-pb-charcoal">
                  {shippingKnown ? formatPkr(shippingPkr) : "To be confirmed"}
                </dd>
              </div>
              {shippingKnown ? (
                <div className="flex items-center justify-between gap-3 border-t border-pb-border pt-3">
                  <dt className="font-bold text-pb-charcoal">Estimated total</dt>
                  <dd className="text-lg font-bold text-pb-charcoal">
                    {hasPriced ? formatPkr(subtotal + (shippingPkr as number)) : "—"}
                  </dd>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-pb-muted">
                  Shipping is confirmed by Pink Baby at checkout.
                </p>
              )}
            </dl>

            <Link href="/checkout" className="pb-cart-checkout mt-5">
              Proceed to checkout
            </Link>

            {!confirmClear ? (
              <button
                type="button"
                className="mt-3 w-full text-center text-sm font-medium text-pb-muted underline-offset-2 hover:text-pb-charcoal hover:underline"
                onClick={() => setConfirmClear(true)}
              >
                Clear cart
              </button>
            ) : (
              <div
                className="mt-3 rounded-xl border border-pb-border bg-[#faf8f7] p-3 text-sm"
                role="group"
                aria-label="Confirm clear cart"
              >
                <p className="text-pb-charcoal">Remove all items from your cart?</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="pb-btn pb-btn-outline flex-1 justify-center !min-h-11"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="pb-btn pb-btn-primary flex-1 justify-center !min-h-11"
                    onClick={() => {
                      clear();
                      setConfirmClear(false);
                    }}
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {crossSells.length > 0 ? (
        <section
          className="rounded-[1.25rem] border border-pb-border bg-white p-4 shadow-[0_4px_16px_rgba(0,0,0,0.05)] sm:p-6"
          aria-label="Pairs well with your picks"
        >
          <h2 className="font-display text-xl font-bold text-pb-charcoal">
            Pairs well with your picks
          </h2>
          <p className="mt-1 text-sm text-pb-muted">
            Complementary essentials chosen for items in your cart.
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {crossSells.map((offer) => {
              // Prefer a source line that already has recipient age so Add works
              // when the same product appears both with and without age.
              const sourceLine =
                lines.find(
                  (l) =>
                    (l.product.id === offer.sourceProductId ||
                      l.catalogId === offer.sourceProductId ||
                      l.item.productId === offer.sourceProductId) &&
                    l.item.buyerBabyAge,
                ) ||
                lines.find(
                  (l) =>
                    l.product.id === offer.sourceProductId ||
                    l.catalogId === offer.sourceProductId ||
                    l.item.productId === offer.sourceProductId,
                );
              const needsOptions =
                productHasSizeVariations(offer.product.sizeVariations) ||
                (offer.product.attributes || []).some((a) => a.terms.length > 0);
              const canQuickAdd =
                !needsOptions && Boolean(sourceLine?.item.buyerBabyAge);

              return (
                <li
                  key={offer.product.id}
                  className="flex flex-col rounded-2xl border border-pb-border bg-white p-2.5"
                >
                  <Link
                    href={`/product/${offer.product.slug}`}
                    className="relative aspect-square w-full overflow-hidden rounded-xl bg-white"
                  >
                    <Image
                      src={offer.product.image}
                      alt={offer.product.imageAlt}
                      fill
                      sizes="(max-width:768px) 45vw, 20vw"
                      className="object-contain p-2"
                    />
                  </Link>
                  <Link
                    href={`/product/${offer.product.slug}`}
                    className="mt-2 line-clamp-2 text-sm font-semibold text-pb-charcoal hover:text-pb-pink"
                  >
                    {offer.product.name}
                  </Link>
                  <p className="mt-1 text-sm font-bold text-pb-charcoal">
                    {formatPkr(offer.product.pricing?.price) || "Price on request"}
                  </p>
                  {canQuickAdd ? (
                    <button
                      type="button"
                      className="pb-btn pb-btn-primary mt-auto w-full justify-center !min-h-11 !text-xs"
                      disabled={addBusyId === offer.product.id}
                      onClick={() => onCrossSellAdd(offer.product, sourceLine)}
                    >
                      {addBusyId === offer.product.id ? "Adding…" : "Add to cart"}
                    </button>
                  ) : (
                    <Link
                      href={`/product/${offer.product.slug}`}
                      className="pb-btn pb-btn-outline mt-auto w-full justify-center !min-h-11 !text-xs"
                    >
                      Choose options
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {pendingReplace ? (
        <div
          className="pb-modal-root is-open fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-replace-title"
        >
          <div className="pb-modal-panel is-open relative w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <h2
              id="cart-replace-title"
              className="font-display text-lg font-bold text-pb-charcoal"
            >
              Replace cart item?
            </h2>
            <p className="mt-2 text-sm text-pb-muted">
              This swaps the current line for{" "}
              <span className="font-semibold text-pb-charcoal">
                {pendingReplace.candidate.name}
              </span>
              . Quantity and recipient details are kept when still valid.
            </p>
            {productHasSizeVariations(pendingReplace.candidate.sizeVariations) ? (
              <label className="mt-4 block text-sm font-semibold">
                Size
                <select
                  className="pb-input mt-1.5"
                  value={replaceSizeId}
                  onChange={(e) => {
                    setReplaceSizeId(e.target.value);
                    setReplaceError(null);
                  }}
                  required
                >
                  <option value="">Select a size</option>
                  {pendingReplace.candidate.sizeVariations
                    .filter((v) => v.enabled)
                    .map((v) => (
                      <option
                        key={v.id}
                        value={v.id}
                        disabled={!isVariationPurchasable(v)}
                      >
                        {v.sizeLabel}
                        {!isVariationPurchasable(v) ? " (out of stock)" : ""}
                      </option>
                    ))}
                </select>
              </label>
            ) : null}
            {replaceError ? (
              <p className="mt-3 text-sm text-red-600" role="alert">
                {replaceError}
              </p>
            ) : null}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="pb-btn pb-btn-outline justify-center"
                onClick={cancelReplace}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pb-btn pb-btn-primary justify-center"
                disabled={replaceBusyKey != null}
                onClick={confirmReplace}
              >
                {replaceBusyKey ? "Replacing…" : "Confirm replace"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
