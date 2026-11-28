"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import { productWhatsAppHref } from "@/lib/whatsapp";
import {
  findSizeVariation,
  isVariationPurchasable,
  sizeVariantKey,
  type SizeVariation,
} from "@/lib/commerce/size-variations";
import { formatPkr } from "@/content/catalog";
import { snapshotFromProduct } from "@/lib/cart-product";
import { resolveEffectiveVariationPrice } from "@/lib/commerce/effective-pricing";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";
import type { Product } from "@/content/products-client";
import { type CartBuyerBabyAge } from "@/lib/cart-buyer-age";
import {
  normalizeAgeMonths,
  readStoredAgePreference,
} from "@/lib/baby-age";
import {
  BabyAgePicker,
  type BabyAgePickerHandle,
} from "@/components/product/BabyAgePicker";
import { ProductShare } from "@/components/product/ProductShare";
import { MOTION } from "@/lib/motion";

type Attribute = {
  name: string;
  terms: string[];
};

type Props = {
  productId: string;
  productName: string;
  productSlug: string;
  /** Canonical absolute PDP URL (server-built). Used for WA order + share. */
  productUrl: string;
  sku: string | null;
  available: boolean;
  unitPrice: number | null;
  attributes?: Attribute[];
  sizeVariations?: SizeVariation[];
  maxQuantity?: number;
  /** Full product when available — used for cart display of CMS-only items. */
  product?: Product;
};

type AgeMode = "unset" | "months" | "gift_or_unsure";
type AtcReminder = "recipient" | "age" | null;

const REMINDER_MS = 2000;

export function ProductActions({
  productId,
  productName,
  productSlug: _productSlug,
  productUrl,
  sku,
  available,
  unitPrice,
  attributes = [],
  sizeVariations = [],
  maxQuantity = 99,
  product,
}: Props) {
  void _productSlug;
  const { addItem } = useCart();
  const { has, toggle } = useWishlist();
  const discountRules = useDiscountRules();
  const wished = has(productId);
  const hasSizes = sizeVariations.length > 0;
  const enabledSizes = useMemo(
    () => sizeVariations.filter((v) => v.enabled),
    [sizeVariations],
  );

  const [qty, setQty] = useState(1);
  // Variable products require an explicit customer choice — never auto-select.
  const [selectedSizeId, setSelectedSizeId] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const attr of attributes) {
      if (attr.terms[0]) init[attr.name] = attr.terms[0];
    }
    return init;
  });
  const [error, setError] = useState<string | null>(null);
  const [addedPulse, setAddedPulse] = useState(false);
  const [adding, setAdding] = useState(false);
  const [heartPop, setHeartPop] = useState(false);

  const [ageMode, setAgeMode] = useState<AgeMode>("unset");
  /** null until the customer chooses — never default unknown shoppers to newborn (0). */
  const [ageMonths, setAgeMonths] = useState<number | null>(null);
  const [atcReminder, setAtcReminder] = useState<AtcReminder>(null);
  const reminderTimerRef = useRef<number | null>(null);
  const recipientRef = useRef<HTMLDivElement>(null);
  const agePickerRef = useRef<BabyAgePickerHandle>(null);
  const forBabyBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Prefill only when the customer previously supplied an age — never invent newborn.
    const stored = readStoredAgePreference();
    if (stored?.status !== "selected") return;
    const months = normalizeAgeMonths(stored.ageMonths);
    if (months == null) return;
    setAgeMode("months");
    setAgeMonths(months);
  }, []);

  useEffect(() => {
    return () => {
      if (reminderTimerRef.current != null) {
        window.clearTimeout(reminderTimerRef.current);
      }
    };
  }, []);

  function showReminder(kind: AtcReminder) {
    if (reminderTimerRef.current != null) {
      window.clearTimeout(reminderTimerRef.current);
      reminderTimerRef.current = null;
    }
    setAtcReminder(kind);
    reminderTimerRef.current = window.setTimeout(() => {
      setAtcReminder(null);
      reminderTimerRef.current = null;
    }, REMINDER_MS);
  }

  useEffect(() => {
    if (!atcReminder) return;
    const id = window.setTimeout(() => {
      if (atcReminder === "age") {
        agePickerRef.current?.focus();
        recipientRef.current?.scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        });
      } else if (atcReminder === "recipient") {
        forBabyBtnRef.current?.focus();
        recipientRef.current?.scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        });
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [atcReminder]);

  const sizeChosen =
    hasSizes &&
    !!selectedSizeId &&
    enabledSizes.some((v) => v.id === selectedSizeId);

  const selectedVariation = sizeChosen
    ? findSizeVariation(sizeVariations, selectedSizeId)
    : null;

  const variantKey = useMemo(() => {
    if (hasSizes && sizeChosen) return sizeVariantKey(selectedSizeId);
    if (!attributes.length) return "";
    return JSON.stringify(selected);
  }, [hasSizes, sizeChosen, selectedSizeId, attributes.length, selected]);

  const variantLabel = useMemo(() => {
    if (hasSizes && selectedVariation) return selectedVariation.sizeLabel;
    if (!attributes.length) return null;
    return Object.entries(selected)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
  }, [hasSizes, selectedVariation, attributes.length, selected]);

  const effectivePrice = selectedVariation
    ? resolveEffectiveVariationPrice(
        selectedVariation,
        {
          id: productId,
          saleStartsAt: product?.saleStartsAt,
          saleEndsAt: product?.saleEndsAt,
        },
        {
          rules: discountRules,
          productId,
          variationId: selectedVariation.id,
        },
      ).price
    : unitPrice;
  const effectiveSku = selectedVariation?.sku ?? sku;
  const maxForSelection = selectedVariation
    ? Math.min(maxQuantity, Math.max(0, selectedVariation.stockQuantity))
    : maxQuantity;
  const sizeReady = !hasSizes || isVariationPurchasable(selectedVariation);
  const canPurchase = hasSizes ? sizeReady && sizeChosen : available;
  const addDisabled = hasSizes ? !canPurchase || adding : !available || adding;

  const resolvedBuyerAge: CartBuyerBabyAge | null =
    ageMode === "gift_or_unsure"
      ? { kind: "gift_or_unsure" }
      : ageMode === "months" && ageMonths != null
        ? { kind: "months", months: ageMonths }
        : null;

  const waHref = productWhatsAppHref({
    name: productName,
    sku: effectiveSku,
    variant: variantLabel,
    quantity: qty,
    unitPricePkr: effectivePrice,
    productUrl,
  });

  function onAdd() {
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
      showReminder("recipient");
      return;
    }
    if (ageMode === "months" && ageMonths == null) {
      showReminder("age");
      return;
    }
    if (!resolvedBuyerAge) {
      showReminder(ageMode === "months" ? "age" : "recipient");
      return;
    }
    if (qty < 1 || qty > maxForSelection) {
      setError(`Quantity must be between 1 and ${maxForSelection}.`);
      return;
    }
    setAtcReminder(null);
    setAdding(true);
    const snapshot = product
      ? snapshotFromProduct({
          ...product,
          sizeVariations: sizeVariations.length
            ? sizeVariations
            : product.sizeVariations || [],
        })
      : undefined;
    const result = addItem(
      productId,
      qty,
      variantKey || undefined,
      snapshot,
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
    }, MOTION.confirm);
  }

  const reminderText =
    atcReminder === "age"
      ? "Please select your baby’s age."
      : atcReminder === "recipient"
        ? "Please choose who this is for."
        : null;

  return (
    <div className="space-y-3">
      {hasSizes ? (
        <label className="block text-sm font-semibold">
          Size
          <select
            className="pb-input mt-1.5"
            value={selectedSizeId}
            required
            aria-required="true"
            onChange={(e) => {
              setSelectedSizeId(e.target.value);
              setQty(1);
              setError(null);
            }}
          >
            <option value="">Select size</option>
            {enabledSizes.map((v) => (
              <option key={v.id} value={v.id} disabled={!isVariationPurchasable(v)}>
                {v.sizeLabel}
                {" — "}
                {formatPkr(v.price)}
                {!isVariationPurchasable(v) ? " (out of stock)" : ""}
              </option>
            ))}
          </select>
        </label>
      ) : (
        attributes.map((attr) => (
          <label key={attr.name} className="block text-sm font-semibold">
            {attr.name}
            <select
              className="pb-input mt-1.5"
              value={selected[attr.name] || ""}
              onChange={(e) =>
                setSelected((prev) => ({ ...prev, [attr.name]: e.target.value }))
              }
            >
              {attr.terms.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </label>
        ))
      )}

      {hasSizes && selectedVariation ? (
        <p className="text-sm text-pb-muted">
          SKU: {selectedVariation.sku} · {formatPkr(selectedVariation.price)}
          {isVariationPurchasable(selectedVariation)
            ? ` · ${selectedVariation.stockQuantity} in stock`
            : " · Out of stock"}
        </p>
      ) : null}

      <div className="pt-0.5">
        <label className="block text-sm font-semibold">
          Quantity
          <input
            type="number"
            min={1}
            max={Math.max(1, maxForSelection)}
            value={qty}
            disabled={!canPurchase}
            onChange={(e) =>
              setQty(
                Math.max(
                  1,
                  Math.min(Math.max(1, maxForSelection), Number(e.target.value) || 1),
                ),
              )
            }
            className="pb-input mt-1.5 w-20 md:w-24"
          />
        </label>
      </div>

      <div className="pb-pdp-actions">
        <div className="pb-pdp-atc-wrap">
          {reminderText ? (
            <p
              className="pb-pdp-age-reminder"
              role="status"
              aria-live="assertive"
            >
              {reminderText}
            </p>
          ) : null}
          <button
            type="button"
            className={[
              "pb-btn pb-btn-primary pb-pdp-action-primary",
              adding && !addedPulse ? "is-pending" : "",
              addedPulse ? "is-confirmed pb-added-pulse" : "",
              error && !adding && !addedPulse ? "is-error" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            disabled={addDisabled}
            onClick={onAdd}
            aria-live="polite"
          >
            {adding && !addedPulse
              ? "Adding…"
              : addedPulse
                ? (
                    <span className="pb-atc-confirm">
                      <span className="pb-atc-check" aria-hidden="true" />
                      Added
                    </span>
                  )
                : hasSizes && !sizeChosen
                  ? "Select a size"
                  : "Add to cart"}
          </button>
        </div>
        <div className="pb-pdp-actions-secondary">
          <button
            type="button"
            className={`pb-btn pb-btn-outline pb-pdp-action-secondary ${heartPop ? "pb-heart-pop" : ""}`}
            aria-pressed={wished}
            onClick={() => {
              toggle(productId);
              setHeartPop(true);
              window.setTimeout(() => setHeartPop(false), MOTION.heart);
            }}
          >
            {wished ? "Wishlisted" : "Wishlist"}
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="pb-btn pb-btn-whatsapp pb-pdp-action-secondary"
          >
            WhatsApp
          </a>
        </div>
      </div>

      <div ref={recipientRef} className="pb-pdp-recipient mt-4">
        <p className="text-sm font-semibold text-pb-charcoal">Who is this for?</p>
        <div className="mt-2">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Who is this for"
          >
            <button
              ref={forBabyBtnRef}
              type="button"
              className={`pb-pdp-recipient-option ${
                ageMode === "months" ? "is-selected" : ""
              }`}
              aria-pressed={ageMode === "months"}
              onClick={() => {
                setAgeMode("months");
                setAtcReminder(null);
                setError(null);
              }}
            >
              For my baby
            </button>
            <button
              type="button"
              className={`pb-pdp-recipient-option ${
                ageMode === "gift_or_unsure" ? "is-selected" : ""
              }`}
              aria-pressed={ageMode === "gift_or_unsure"}
              onClick={() => {
                setAgeMode("gift_or_unsure");
                setAtcReminder(null);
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
              invalid={atcReminder === "age"}
              onChange={(months) => {
                setAgeMonths(months);
                setAtcReminder(null);
                setError(null);
              }}
            />
          ) : null}
          {ageMode === "gift_or_unsure" ? (
            <p className="mt-3 text-xs text-pb-muted">
              Gift / not sure — no baby age required for this item.
            </p>
          ) : null}
        </div>
      </div>

      <ProductShare productName={productName} productUrl={productUrl} />

      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      <p className="text-xs text-pb-muted">
        WhatsApp opens a prefilled message only — it does not place or pay for an order.
      </p>
    </div>
  );
}
