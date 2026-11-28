"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Product } from "@/content/products-client";
import { formatPkr } from "@/content/catalog";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import { IconEye, IconHeart, IconShoppingCart } from "@/components/icons";
import {
  displaySku,
  resolveCardSummary,
  resolveProductHighlightFacts,
  shouldBoostCardImage,
} from "@/lib/product-content";
import {
  resolveQuickAddBuyerBabyAge,
  type CartBuyerBabyAge,
} from "@/lib/cart-buyer-age";
import { snapshotFromProduct } from "@/lib/cart-product";
import {
  resolveEffectiveProductPricing,
  resolveEffectiveVariationPrice,
} from "@/lib/commerce/effective-pricing";
import {
  findSizeVariation,
  isVariationPurchasable,
  sizeVariantKey,
} from "@/lib/commerce/size-variations";
import {
  formatAgeSuitabilitySentence,
  normalizeAgeMonths,
  readStoredAgePreference,
} from "@/lib/baby-age";
import {
  BabyAgePicker,
  type BabyAgePickerHandle,
} from "@/components/product/BabyAgePicker";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";
import { MOTION } from "@/lib/motion";
import { useRouter } from "next/navigation";

const controlBtnClass =
  "pb-card-control inline-flex items-center justify-center rounded-full border border-pb-border/80 bg-white text-pb-pink shadow-sm hover:border-pb-pink/40 hover:bg-pb-blush focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink";

function galleryImages(product: Product): { src: string; alt: string }[] {
  const fromGallery = (product.images || [])
    .filter((img) => img?.src)
    .map((img) => ({ src: img.src, alt: img.alt || product.imageAlt || product.name }));
  if (fromGallery.length > 0) {
    const hasPrimary = fromGallery.some((img) => img.src === product.image);
    if (product.image && !hasPrimary) {
      return [{ src: product.image, alt: product.imageAlt || product.name }, ...fromGallery];
    }
    return fromGallery;
  }
  if (product.image) {
    return [{ src: product.image, alt: product.imageAlt || product.name }];
  }
  return [];
}

export function ProductCard({
  product,
  layout = "grid",
}: {
  product: Product;
  layout?: "grid" | "list";
}) {
  const router = useRouter();
  const { has, toggle } = useWishlist();
  const { addItem } = useCart();
  const [quickOpen, setQuickOpen] = useState(false);
  const hasSizeVariations = (product.sizeVariations?.length ?? 0) > 0;
  const [addedPulse, setAddedPulse] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const wished = has(product.id);
  const discountRules = useDiscountRules();
  const effective = resolveEffectiveProductPricing(product, {
    rules: discountRules,
    productId: product.id,
  });
  const priceLabel = formatPkr(effective.price);
  const regularLabel =
    effective.onSale && effective.regularPrice != null
      ? formatPkr(effective.regularPrice)
      : null;
  const saleBadge = effective.onSale
    ? effective.badgeLabel?.trim() || "Sale"
    : null;
  const dealBadge = effective.onSale
    ? effective.dealLabel?.trim() || null
    : null;
  const needsOptions =
    hasSizeVariations ||
    product.attributes.some((a) => a.terms.length > 0);
  const sku = displaySku(product.sku, product.name);
  const href = `/product/${product.slug}`;
  const highlightFacts = resolveProductHighlightFacts({
    description: product.description,
    shortDescription: product.shortDescription,
    highlights: product.highlights,
  });
  const images = useMemo(() => galleryImages(product), [product]);
  const activeImage = images[Math.min(imageIndex, Math.max(images.length - 1, 0))];
  const showGalleryDots = images.length > 1;
  const blurb = resolveCardSummary({
    name: product.name,
    description: product.description,
    shortDescription: product.shortDescription,
    highlights: product.highlights,
  });
  const boostImage = shouldBoostCardImage(product);

  function openQuickView() {
    setQuickOpen(true);
  }

  function onPrimaryAction() {
    if (!product.available || adding || addError) return;
    if (needsOptions) {
      if (hasSizeVariations) {
        openQuickView();
        return;
      }
      router.push(href);
      return;
    }
    setAddError(false);
    setAdding(true);
    const result = addItem(
      product.id,
      1,
      undefined,
      undefined,
      resolveQuickAddBuyerBabyAge(),
    );
    if (result?.ok !== false) {
      setAddedPulse(true);
      window.setTimeout(() => {
        setAddedPulse(false);
        setAdding(false);
      }, MOTION.confirm);
    } else {
      setAdding(false);
      setAddError(true);
      window.setTimeout(() => setAddError(false), MOTION.error);
    }
  }

  function onWishlist() {
    toggle(product.id);
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), MOTION.heart);
  }

  const cartDisabled =
    (!product.available && !needsOptions) || adding || addError;
  const cartLabel = !product.available
    ? "Out of stock"
    : needsOptions
      ? "Choose options"
      : addError
        ? "Couldn’t add"
        : adding && !addedPulse
          ? "Adding…"
          : addedPulse
            ? "Added"
            : "Add to cart";

  const isList = layout === "list";

  return (
    <article
      data-flip-id={product.id}
      className={
        isList
          ? "pb-product-shop-card pb-product-shop-card--list pb-card-lift flex h-full flex-row gap-3 rounded-[1.35rem] border border-pb-border bg-white p-2.5 md:gap-4 md:p-3"
          : "pb-product-shop-card group/card flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-pb-border bg-white"
      }
    >
      <div
        className={`pb-product-media group relative ${
          boostImage ? "pb-product-media--boost" : ""
        } ${
          isList
            ? "h-32 w-32 shrink-0 overflow-hidden rounded-[1rem] bg-white sm:h-40 sm:w-40"
            : "aspect-square w-full overflow-hidden rounded-t-[1.35rem] bg-white"
        }`}
      >
        {activeImage ? (
          <Link
            href={href}
            className="absolute inset-0 z-0"
            aria-label={`View ${product.name}`}
          >
            <Image
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              sizes={
                isList
                  ? "160px"
                  : "(max-width:640px) 50vw, (max-width:1280px) 33vw, 25vw"
              }
              className="pb-img-zoom object-contain p-3 md:p-4"
            />
          </Link>
        ) : null}

        <div className="absolute right-2 top-2 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            className={controlBtnClass}
            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wished}
            onClick={onWishlist}
          >
            <IconHeart
              className={`h-4 w-4 md:h-[1.125rem] md:w-[1.125rem] ${heartPop ? "pb-heart-pop" : ""}`}
              style={{ fill: wished ? "currentColor" : "none" }}
            />
          </button>
          <button
            type="button"
            title="Quick view"
            aria-label="Quick view"
            className={`${controlBtnClass} text-pb-charcoal hover:text-pb-pink`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openQuickView();
            }}
          >
            <IconEye className="h-4 w-4 md:h-[1.125rem] md:w-[1.125rem]" />
          </button>
        </div>

        <div className="pointer-events-none absolute left-0 top-0 z-10 flex max-w-[75%] flex-col items-start gap-1">
          {saleBadge ? (
            <span className="rounded-br-xl bg-pb-pink-dark px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm md:text-[11px]">
              {saleBadge}
            </span>
          ) : null}
          {dealBadge ? (
            <span className="rounded-br-lg bg-pb-charcoal px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              {dealBadge}
            </span>
          ) : null}
          {!product.available ? (
            <span className="rounded-br-lg bg-pb-charcoal/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Out of stock
            </span>
          ) : null}
          {product.isNewArrival ? (
            <span className="rounded-br-lg bg-pb-pink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              New
            </span>
          ) : null}
        </div>

        {showGalleryDots ? (
          <div
            className="absolute inset-x-0 bottom-2 z-10 flex items-center justify-center gap-1.5"
            role="tablist"
            aria-label="Product images"
          >
            {images.map((img, i) => (
              <button
                key={`${img.src}-${i}`}
                type="button"
                role="tab"
                aria-selected={i === imageIndex}
                aria-label={`Show image ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === imageIndex
                    ? "w-3.5 bg-pb-pink"
                    : "w-1.5 bg-pb-border hover:bg-pb-muted"
                }`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setImageIndex(i);
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div
        className={`flex min-w-0 flex-1 flex-col text-left ${
          isList ? "justify-center px-1 py-0.5" : "px-3 pb-3 pt-3 md:px-3.5 md:pb-3.5"
        }`}
      >
        <h3
          className={`font-semibold leading-snug text-pb-charcoal ${
            isList
              ? "line-clamp-2 text-sm md:text-base"
              : "line-clamp-2 min-h-[2.55rem] text-[0.875rem] md:min-h-[2.7rem] md:text-[0.9375rem]"
          }`}
        >
          <Link href={href} className="hover:text-pb-pink">
            {product.name}
          </Link>
        </h3>

        {blurb ? (
          <p
            className={`mt-1 text-pb-muted ${
              isList
                ? "line-clamp-2 text-xs md:text-sm"
                : "line-clamp-2 min-h-[2.25rem] text-[0.75rem] leading-snug md:min-h-[2.4rem] md:text-[0.8125rem]"
            }`}
          >
            {blurb}
          </p>
        ) : isList ? null : (
          <p
            className="mt-1 min-h-[2.25rem] md:min-h-[2.4rem]"
            aria-hidden="true"
          />
        )}

        <p
          className={`mt-1.5 text-[0.6875rem] font-semibold md:text-xs ${
            product.available ? "text-emerald-700" : "text-pb-muted"
          }`}
        >
          {product.available ? "In stock" : "Out of stock"}
        </p>

        <div
          className={`pb-product-card-actions ${isList ? "!pt-2" : ""}`}
        >
          <div className="min-w-0">
            {priceLabel ? (
              <p className="text-[0.9375rem] font-bold leading-tight text-pb-charcoal md:text-base">
                {regularLabel ? (
                  <span className="mr-1.5 block text-[0.75rem] font-medium text-pb-muted line-through md:inline md:text-sm">
                    {regularLabel}
                  </span>
                ) : null}
                {hasSizeVariations ? (
                  <span className="mr-1 text-[0.7rem] font-medium text-pb-muted">
                    From
                  </span>
                ) : null}
                {priceLabel}
              </p>
            ) : (
              <p className="text-sm text-pb-muted">Price on request</p>
            )}
          </div>

          <button
            type="button"
            className={[
              "pb-product-cart-btn",
              adding && !addedPulse ? "is-pending" : "",
              addedPulse ? "is-confirmed pb-added-pulse" : "",
              addError ? "is-error" : "",
              !product.available ? "is-disabled" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            disabled={cartDisabled}
            onClick={onPrimaryAction}
            aria-label={cartLabel}
            aria-live="polite"
            title={cartLabel}
          >
            <IconShoppingCart aria-hidden="true" />
            <span className="pb-product-cart-label">
              {addedPulse ? (
                <span className="pb-atc-confirm">
                  <span className="pb-atc-check" aria-hidden="true" />
                  Added
                </span>
              ) : (
                cartLabel
              )}
            </span>
          </button>
        </div>
      </div>

      {quickOpen ? (
        <QuickViewModal
          product={product}
          onClose={() => setQuickOpen(false)}
        />
      ) : null}
    </article>
  );
}

type QvAgeMode = "unset" | "months" | "gift_or_unsure";

function QuickViewModal({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const agePickerRef = useRef<BabyAgePickerHandle>(null);
  const forBabyRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const { addItem } = useCart();
  const discountRules = useDiscountRules();
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const [selectedSizeId, setSelectedSizeId] = useState("");
  const [imageIndex, setImageIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ageMode, setAgeMode] = useState<QvAgeMode>("unset");
  const [ageMonths, setAgeMonths] = useState<number | null>(null);
  const [ageReminder, setAgeReminder] = useState<string | null>(null);
  const reminderTimerRef = useRef<number | null>(null);

  const images = useMemo(() => galleryImages(product), [product]);
  const activeImage = images[Math.min(imageIndex, Math.max(images.length - 1, 0))];

  const sizeVariations = product.sizeVariations || [];
  const hasSizes = sizeVariations.length > 0;
  const enabledSizes = useMemo(
    () => sizeVariations.filter((v) => v.enabled),
    [sizeVariations],
  );
  const selectedVariation =
    hasSizes && selectedSizeId
      ? findSizeVariation(sizeVariations, selectedSizeId)
      : null;
  const sizeChosen = Boolean(
    selectedVariation && enabledSizes.some((v) => v.id === selectedVariation.id),
  );

  const capacityGroup = (product.linkedOptionGroups || []).find(
    (g) => g.axis === "capacity",
  );
  const hasCapacityOptions = Boolean(
    capacityGroup && capacityGroup.options.length >= 2,
  );

  const productEffective = resolveEffectiveProductPricing(product, {
    rules: discountRules,
    productId: product.id,
  });
  const variationEffective = selectedVariation
    ? resolveEffectiveVariationPrice(
        selectedVariation,
        {
          id: product.id,
          saleStartsAt: product.saleStartsAt,
          saleEndsAt: product.saleEndsAt,
        },
        {
          rules: discountRules,
          productId: product.id,
          variationId: selectedVariation.id,
        },
      )
    : null;

  const livePrice = variationEffective?.price ?? productEffective.price;
  const liveRegular =
    variationEffective?.onSale && variationEffective.regularPrice != null
      ? variationEffective.regularPrice
      : productEffective.onSale && productEffective.regularPrice != null
        ? productEffective.regularPrice
        : null;
  const onSale = Boolean(
    variationEffective ? variationEffective.onSale : productEffective.onSale,
  );
  const saleBadge = onSale
    ? (variationEffective?.badgeLabel || productEffective.badgeLabel || "Sale")?.trim() ||
      "Sale"
    : null;

  const baseSku = displaySku(product.sku, product.name);
  const liveSku = selectedVariation?.sku
    ? displaySku(selectedVariation.sku, product.name)
    : baseSku;

  const sizeReady = !hasSizes || isVariationPurchasable(selectedVariation);
  const stockLabel = hasSizes
    ? !sizeChosen
      ? "Select a size"
      : sizeReady
        ? `${selectedVariation!.stockQuantity} in stock`
        : "Out of stock"
    : product.available
      ? "In stock"
      : "Out of stock";
  const inStock = hasSizes ? sizeChosen && sizeReady : product.available;

  const highlightFacts = resolveProductHighlightFacts({
    description: product.description,
    shortDescription: product.shortDescription,
    highlights: product.highlights,
  });
  const summary = resolveCardSummary({
    name: product.name,
    description: product.description,
    shortDescription: product.shortDescription,
    highlights: product.highlights,
  });
  const ageSentence = formatAgeSuitabilitySentence(product.ageSuitability);

  const maxQty = selectedVariation
    ? Math.min(99, Math.max(0, selectedVariation.stockQuantity))
    : 99;
  const canPurchase = hasSizes
    ? sizeChosen && sizeReady && qty >= 1 && qty <= maxQty
    : product.available && qty >= 1 && qty <= 99;

  const resolvedBuyerAge: CartBuyerBabyAge | null =
    ageMode === "gift_or_unsure"
      ? { kind: "gift_or_unsure" }
      : ageMode === "months" && ageMonths != null
        ? { kind: "months", months: ageMonths }
        : null;

  function clearReminderSoon() {
    if (reminderTimerRef.current != null) {
      window.clearTimeout(reminderTimerRef.current);
    }
    reminderTimerRef.current = window.setTimeout(() => {
      setAgeReminder(null);
      reminderTimerRef.current = null;
    }, 2000);
  }

  function showAgeReminder(message: string, focus: "recipient" | "age") {
    setAgeReminder(message);
    clearReminderSoon();
    window.setTimeout(() => {
      if (focus === "age") agePickerRef.current?.focus();
      else forBabyRef.current?.focus();
    }, 0);
  }

  function requestClose() {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    window.setTimeout(() => onClose(), MOTION.quickView);
  }

  function bumpQty(delta: number) {
    const ceiling = Math.max(1, maxQty || 1);
    setQty((prev) => Math.min(ceiling, Math.max(1, prev + delta)));
    setError(null);
  }

  function onAddToCart() {
    setError(null);
    if (adding) return;
    if (hasSizes && !sizeChosen) {
      setError("Please select a size.");
      return;
    }
    if (!canPurchase) {
      setError(
        hasSizes
          ? "Select an in-stock size to add this item."
          : "This product is currently unavailable.",
      );
      return;
    }
    if (ageMode === "unset") {
      showAgeReminder("Please choose who this is for.", "recipient");
      return;
    }
    if (ageMode === "months" && ageMonths == null) {
      showAgeReminder("Please select your baby’s age.", "age");
      return;
    }
    if (!resolvedBuyerAge) {
      showAgeReminder("Please choose who this is for.", "recipient");
      return;
    }
    setAgeReminder(null);
    setAdding(true);
    const variantKey =
      hasSizes && selectedVariation
        ? sizeVariantKey(selectedVariation.id)
        : undefined;
    const result = addItem(
      product.id,
      qty,
      variantKey,
      snapshotFromProduct(product),
      resolvedBuyerAge,
    );
    if (!result.ok) {
      setError("Could not add to cart.");
      setAdding(false);
      return;
    }
    setAddedPulse(true);
    window.setTimeout(() => {
      setAddedPulse(false);
      setAdding(false);
      requestClose();
    }, MOTION.confirm);
  }

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const stored = readStoredAgePreference();
    if (stored?.status === "selected") {
      const months = normalizeAgeMonths(stored.ageMonths);
      if (months != null) {
        setAgeMode("months");
        setAgeMonths(months);
      }
    }
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const nodes = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      if (reminderTimerRef.current != null) {
        window.clearTimeout(reminderTimerRef.current);
      }
      prevFocus.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close via requestClose
  }, [mounted]);

  useEffect(() => {
    setImageIndex(0);
  }, [product.id]);

  if (!mounted) return null;

  const qtyDisabled = hasSizes ? !sizeChosen || !sizeReady : !product.available;
  const addDisabled = !canPurchase || adding;

  return createPortal(
    <div
      className={`pb-modal-root pb-qv-root fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-6 ${
        closing ? "!opacity-0" : "is-open !opacity-100"
      }`}
      role="presentation"
      onClick={requestClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`pb-modal-panel pb-qv-panel relative flex max-h-[calc(100dvh-48px)] w-[min(1000px,calc(100vw-48px))] flex-col overflow-hidden overflow-x-hidden rounded-xl bg-white sm:rounded-xl ${
          closing ? "!opacity-0" : "!opacity-100"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          className="pb-qv-close absolute right-3 top-3 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-pb-border/70 bg-white text-pb-charcoal hover:bg-pb-blush focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink md:right-4 md:top-4"
          aria-label="Close quick view"
          onClick={requestClose}
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>

        <div className="pb-qv-body grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto overscroll-contain p-5 md:grid-cols-[minmax(0,0.45fr)_minmax(0,0.55fr)] md:gap-8 md:overflow-hidden md:p-8 md:pr-14">
          <div className="pb-qv-media-col flex min-w-0 flex-col gap-3">
            <div className="pb-qv-media relative h-[220px] w-full shrink-0 bg-[#fafafa] md:h-[420px]">
              {activeImage?.src ? (
                <Image
                  key={activeImage.src}
                  src={activeImage.src}
                  alt={activeImage.alt || product.name}
                  fill
                  sizes="(max-width:768px) 100vw, 450px"
                  className="object-contain p-3 md:p-4"
                  priority
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-pb-muted">
                  No image
                </div>
              )}
            </div>
            {images.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product images">
                {images.map((img, i) => {
                  const selected = i === imageIndex;
                  return (
                    <button
                      key={`${img.src}-${i}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Show image ${i + 1}`}
                      className={`relative h-12 w-12 overflow-hidden rounded-md border bg-white ${
                        selected
                          ? "border-pb-pink"
                          : "border-pb-border hover:border-pb-pink/50"
                      }`}
                      onClick={() => setImageIndex(i)}
                    >
                      <Image
                        src={img.src}
                        alt=""
                        fill
                        sizes="48px"
                        className="object-contain p-0.5"
                      />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="pb-qv-details flex min-h-0 min-w-0 flex-col md:overflow-y-auto md:overscroll-contain">
            <h3
              id={titleId}
              className="pr-8 font-display text-[1.25rem] font-bold leading-snug text-pb-charcoal md:text-2xl md:leading-snug"
            >
              {product.name}
            </h3>
            {liveSku ? (
              <p className="mt-1.5 text-xs text-pb-muted md:text-sm">SKU: {liveSku}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              {liveRegular != null &&
              livePrice != null &&
              liveRegular > livePrice ? (
                <span className="text-sm text-pb-muted line-through md:text-base">
                  {formatPkr(liveRegular)}
                </span>
              ) : null}
              <span className="text-xl font-bold text-pb-charcoal md:text-[1.375rem]">
                {formatPkr(livePrice) || "Price on request"}
              </span>
              {hasSizes && !sizeChosen ? (
                <span className="text-xs text-pb-muted">Select size for exact price</span>
              ) : null}
              {saleBadge ? (
                <span className="rounded bg-pb-blush px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pb-pink-dark">
                  {saleBadge}
                </span>
              ) : null}
            </div>

            {summary ? (
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-pb-muted">
                {summary}
              </p>
            ) : null}

            {hasCapacityOptions ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-pb-muted">
                  Capacity
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Capacity">
                  {capacityGroup!.options.map((opt) => {
                    const selected = opt.slug === product.slug;
                    return (
                      <button
                        key={opt.slug}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`rounded-md border px-2.5 py-1.5 text-sm font-semibold ${
                          selected
                            ? "border-pb-pink bg-pb-blush/50 text-pb-charcoal"
                            : "border-pb-border text-pb-charcoal hover:border-pb-pink/50"
                        }`}
                        onClick={() => {
                          if (selected) return;
                          requestClose();
                          router.push(`/product/${opt.slug}`, { scroll: false });
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {hasSizes ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-pb-muted">
                  Size
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {enabledSizes.map((v) => {
                    const purchasable = isVariationPurchasable(v);
                    const selected = selectedSizeId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={!purchasable && !selected}
                        aria-pressed={selected}
                        className={`rounded-md border px-2.5 py-1.5 text-sm font-semibold ${
                          selected
                            ? "border-pb-pink bg-pb-blush/50 text-pb-charcoal"
                            : purchasable
                              ? "border-pb-border text-pb-charcoal hover:border-pb-pink/50"
                              : "cursor-not-allowed border-pb-border/60 text-pb-muted opacity-60"
                        }`}
                        onClick={() => {
                          setSelectedSizeId(v.id);
                          setQty(1);
                          setError(null);
                        }}
                      >
                        {v.sizeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {(highlightFacts.material ||
              highlightFacts.teatFlow ||
              ageSentence) ? (
              <dl className="pb-qv-specs mt-4 space-y-1.5">
                {highlightFacts.material ? (
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 text-sm">
                    <dt className="text-pb-muted">Material</dt>
                    <dd className="font-semibold text-pb-charcoal">
                      {highlightFacts.material}
                    </dd>
                  </div>
                ) : null}
                {highlightFacts.teatFlow ? (
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 text-sm">
                    <dt className="text-pb-muted">Teat flow</dt>
                    <dd className="font-semibold text-pb-charcoal">
                      {highlightFacts.teatFlow}
                    </dd>
                  </div>
                ) : null}
                {ageSentence ? (
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2 text-sm">
                    <dt className="text-pb-muted">Suitable age</dt>
                    <dd className="font-medium text-[#3d7a5a]">{ageSentence}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            <p
              className={`mt-3 text-sm font-semibold ${
                inStock ? "text-emerald-700" : "text-pb-muted"
              }`}
            >
              {stockLabel}
            </p>

            {error ? (
              <p className="mt-2 text-sm font-medium text-red-600" role="alert">
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="pb-qv-qty inline-flex h-11 items-center rounded-md border border-pb-border md:h-12">
                <button
                  type="button"
                  className="h-full w-10 text-lg font-semibold text-pb-charcoal disabled:opacity-40"
                  aria-label="Decrease quantity"
                  disabled={qtyDisabled || qty <= 1}
                  onClick={() => bumpQty(-1)}
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, maxQty || 1)}
                  value={qty}
                  disabled={qtyDisabled}
                  aria-label="Quantity"
                  className="h-full w-12 border-x border-pb-border bg-white text-center text-sm font-semibold outline-none"
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value));
                    if (!Number.isFinite(n)) return;
                    setQty(Math.min(Math.max(1, n), Math.max(1, maxQty || 1)));
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  className="h-full w-10 text-lg font-semibold text-pb-charcoal disabled:opacity-40"
                  aria-label="Increase quantity"
                  disabled={qtyDisabled || qty >= Math.max(1, maxQty || 1)}
                  onClick={() => bumpQty(1)}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="pb-btn pb-btn-primary h-11 min-h-11 flex-1 px-5 text-sm md:h-12 md:min-h-12 sm:flex-none sm:min-w-[10rem]"
                disabled={addDisabled}
                onClick={onAddToCart}
              >
                {addedPulse
                  ? "Added"
                  : adding
                    ? "Adding…"
                    : !product.available && !hasSizes
                      ? "Out of stock"
                      : "Add to cart"}
              </button>
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold text-pb-charcoal">Who is this for?</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  ref={forBabyRef}
                  type="button"
                  className={`rounded-md border px-2.5 py-1.5 text-sm font-semibold ${
                    ageMode === "months"
                      ? "border-pb-pink bg-pb-blush/50 text-pb-charcoal"
                      : "border-pb-border text-pb-muted hover:border-pb-pink/40"
                  }`}
                  aria-pressed={ageMode === "months"}
                  onClick={() => {
                    setAgeMode("months");
                    setAgeReminder(null);
                    setError(null);
                  }}
                >
                  For my baby
                </button>
                <button
                  type="button"
                  className={`rounded-md border px-2.5 py-1.5 text-sm font-semibold ${
                    ageMode === "gift_or_unsure"
                      ? "border-pb-pink bg-pb-blush/50 text-pb-charcoal"
                      : "border-pb-border text-pb-muted hover:border-pb-pink/40"
                  }`}
                  aria-pressed={ageMode === "gift_or_unsure"}
                  onClick={() => {
                    setAgeMode("gift_or_unsure");
                    setAgeReminder(null);
                    setError(null);
                  }}
                >
                  Buying as a gift
                </button>
              </div>
              {ageMode === "months" ? (
                <BabyAgePicker
                  ref={agePickerRef}
                  value={ageMonths}
                  onChange={(months) => {
                    setAgeMonths(months);
                    setAgeReminder(null);
                    setError(null);
                  }}
                />
              ) : null}
              {ageReminder ? (
                <p
                  className="mt-2 text-xs font-semibold text-amber-800"
                  role="status"
                  aria-live="assertive"
                >
                  {ageReminder}
                </p>
              ) : null}
            </div>

            <Link
              href={`/product/${product.slug}`}
              className="mt-3 text-sm font-semibold text-pb-pink hover:text-pb-pink-dark"
              onClick={requestClose}
            >
              View full details
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
