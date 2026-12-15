"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { useCart } from "@/components/cart/CartContext";
import { OrderLineText } from "@/components/order/OrderLineText";
import { apiFetch } from "@/lib/client-fetch";
import { formatPkr } from "@/content/catalog";
import { resolveCartProduct } from "@/lib/cart-product";
import { useDiscountRules } from "@/components/shop/DiscountRulesProvider";
import {
  findSizeVariation,
  parseSizeVariantKey,
} from "@/lib/commerce/size-variations";
import { isValidPhone, pakistanProvinces } from "@/lib/validation";

type PaymentMethod = {
  id: string;
  label: string;
  description: string;
};

type Props = {
  paymentMethods: PaymentMethod[];
  shippingConfigured: boolean;
  shippingPkr: number | null;
  prefill?: {
    fullName?: string;
    email?: string;
    phone?: string;
  };
};

export function CheckoutForm({
  paymentMethods,
  shippingConfigured,
  shippingPkr,
  prefill,
}: Props) {
  const router = useRouter();
  const { items, ready, clear } = useCart();
  const discountRules = useDiscountRules();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(
    paymentMethods[0]?.id || "order_request",
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const lines = useMemo(
    () =>
      items
        .map((item) => {
          const product = resolveCartProduct(item, discountRules);
          if (!product) return null;
          const variationId = parseSizeVariantKey(item.variantKey);
          const variation = variationId
            ? findSizeVariation(product.sizeVariations || [], variationId)
            : null;
          return {
            item,
            product,
            variantLabel: variation?.sizeLabel || null,
            sku: variation?.sku || product.sku || null,
          };
        })
        .filter((l): l is NonNullable<typeof l> => !!l),
    [items, discountRules],
  );

  const subtotal = lines.reduce((sum, { item, product }) => {
    const unit = product.pricing?.price;
    return unit == null ? sum : sum + unit * item.quantity;
  }, 0);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const phoneValue = String(form.get("phone") || "");

    if (!isValidPhone(phoneValue)) {
      setError("Please enter a valid phone number (at least 10 digits).");
      return;
    }
    if (!acceptedTerms) {
      setError("Please read and agree to the Terms and Conditions.");
      return;
    }

    setBusy(true);

    const res = await apiFetch("/api/checkout", {
      method: "POST",
      json: {
        fullName: String(form.get("fullName") || ""),
        email: String(form.get("email") || ""),
        phone: phoneValue,
        line1: String(form.get("line1") || ""),
        line2: String(form.get("line2") || ""),
        city: String(form.get("city") || ""),
        province: String(form.get("province") || ""),
        postalCode: String(form.get("postalCode") || ""),
        paymentMethod: selectedPayment,
        notes: String(form.get("notes") || ""),
        acceptedTerms,
        idempotencyKey,
        items: items.map((i) => {
          const product = resolveCartProduct(i, discountRules);
          return {
            productId: i.productId,
            quantity: i.quantity,
            variantKey: i.variantKey,
            ...(i.buyerBabyAge ? { buyerBabyAge: i.buyerBabyAge } : {}),
            claimedUnitPrice: product?.pricing?.price ?? null,
          };
        }),
      },
    });

    const data = (await res.json()) as {
      error?: string;
      order?: { reference: string; trackingToken: string };
      paymentNote?: string;
    };

    setBusy(false);
    if (!res.ok || !data.order) {
      setError(data.error || "Checkout failed.");
      return;
    }

    clear();
    const qs = new URLSearchParams({
      token: data.order.trackingToken,
    });
    router.push(`/checkout/confirmation/${data.order.reference}?${qs.toString()}`);
  }

  if (!ready) return <p className="text-sm text-pb-muted">Loading checkout…</p>;

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-pb-border bg-white p-6">
        <p className="font-semibold">Your cart is empty.</p>
        <Link href="/search" className="pb-btn pb-btn-primary mt-4 inline-flex">
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4 rounded-2xl border border-pb-border bg-white p-5">
        <h2 className="font-display text-xl font-bold">Shipping details</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm font-semibold md:col-span-2">
            Full name <span className="text-red-600" aria-hidden="true">*</span>
            <input
              className="pb-input mt-1"
              name="fullName"
              required
              defaultValue={prefill?.fullName || ""}
            />
          </label>
          <label className="block text-sm font-semibold">
            Email <span className="text-red-600" aria-hidden="true">*</span>
            <input
              className="pb-input mt-1"
              type="email"
              name="email"
              required
              defaultValue={prefill?.email || ""}
            />
          </label>
          <label className="block text-sm font-semibold">
            Phone <span className="text-red-600" aria-hidden="true">*</span>
            <input
              className="pb-input mt-1"
              type="tel"
              inputMode="tel"
              name="phone"
              required
              defaultValue={prefill?.phone || ""}
              placeholder="+92 300 1234567"
            />
          </label>
          <label className="block text-sm font-semibold md:col-span-2">
            Address line 1 <span className="text-red-600" aria-hidden="true">*</span>
            <input className="pb-input mt-1" name="line1" required />
          </label>
          <label className="block text-sm font-semibold md:col-span-2">
            Address line 2{" "}
            <span className="font-normal text-pb-muted">(Optional)</span>
            <input className="pb-input mt-1" name="line2" />
          </label>
          <label className="block text-sm font-semibold">
            City <span className="text-red-600" aria-hidden="true">*</span>
            <input className="pb-input mt-1" name="city" required />
          </label>
          <label className="block text-sm font-semibold">
            Province <span className="text-red-600" aria-hidden="true">*</span>
            <select className="pb-input mt-1" name="province" required defaultValue="Punjab">
              {pakistanProvinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Postal code{" "}
            <span className="font-normal text-pb-muted">(Optional)</span>
            <input className="pb-input mt-1" name="postalCode" />
          </label>
          <label className="block text-sm font-semibold md:col-span-2">
            Order notes{" "}
            <span className="font-normal text-pb-muted">(Optional)</span>
            <textarea className="pb-input mt-1 min-h-20" name="notes" maxLength={500} />
          </label>
        </div>

        <fieldset className="space-y-3 pt-2">
          <legend className="font-display text-xl font-bold">Payment</legend>
          {paymentMethods.map((method) => {
            const checked = selectedPayment === method.id;
            return (
              <div
                key={method.id}
                className="rounded-xl border border-pb-border p-3"
              >
                <label className="flex cursor-pointer gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.id}
                    checked={checked}
                    onChange={() => setSelectedPayment(method.id)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-semibold">{method.label}</span>
                    <span className="block text-sm text-pb-muted">
                      {method.description}
                    </span>
                  </span>
                </label>
                {method.id === "cod" && checked ? (
                  <p className="mt-2.5 rounded-lg border border-pb-border bg-pb-blush/35 px-3 py-2 text-sm font-medium text-pb-charcoal">
                    Pay with cash upon delivery.
                  </p>
                ) : null}
              </div>
            );
          })}
        </fieldset>

        <div className="space-y-3 border-t border-pb-border pt-4 text-sm text-pb-charcoal">
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm font-medium text-pb-charcoal">
            Used products cannot be returned or exchanged.
          </p>

          <p className="leading-relaxed text-pb-muted">
            Your personal data will be used to process your order, support your
            experience throughout this website, and for other purposes described
            in our{" "}
            <Link
              href="/privacy"
              className="font-semibold text-pb-pink underline hover:text-pb-pink-dark"
            >
              privacy policy
            </Link>
            .
          </p>

          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug">
            <input
              type="checkbox"
              name="acceptedTerms"
              checked={acceptedTerms}
              onChange={(e) => {
                setAcceptedTerms(e.target.checked);
                if (error) setError(null);
              }}
              required
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-pb-border accent-pb-pink"
            />
            <span>
              I have read and agree to the{" "}
              <Link
                href="/terms"
                className="font-semibold text-pb-pink underline hover:text-pb-pink-dark"
              >
                Terms and Conditions
              </Link>{" "}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </span>
          </label>
        </div>

        {error ? (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
          <button
            type="submit"
            className="pb-btn pb-btn-primary w-full sm:w-auto"
            disabled={busy}
          >
            {busy ? "Placing order…" : "Place order request"}
          </button>
          <Link
            href="/"
            className="pb-btn pb-btn-outline w-full text-center sm:w-auto"
          >
            Continue shopping
          </Link>
        </div>
      </div>

      <aside className="h-fit rounded-2xl border border-pb-border bg-white p-5">
        <h2 className="font-display text-xl font-bold">Order summary</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {lines.map(({ item, product, variantLabel, sku }) => (
            <li
              key={`${product.id}-${item.variantKey || ""}-${item.buyerBabyAge ? JSON.stringify(item.buyerBabyAge) : "unset"}`}
              className="flex justify-between gap-3"
            >
              <OrderLineText
                productName={product.name}
                quantity={item.quantity}
                sku={sku}
                variantLabel={variantLabel}
                buyerBabyAge={item.buyerBabyAge}
              />
              <span className="shrink-0 font-semibold">
                {formatPkr((product.pricing?.price || 0) * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-pb-border pt-4 text-sm">
          {shippingConfigured && shippingPkr != null ? (
            <>
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="font-semibold">{formatPkr(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Delivery charges</dt>
                <dd className="font-semibold">{formatPkr(shippingPkr)}</dd>
              </div>
              <div className="flex justify-between text-base">
                <dt className="font-bold">Total</dt>
                <dd className="font-bold">{formatPkr(subtotal + shippingPkr)}</dd>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between">
                <dt>Delivery charges</dt>
                <dd className="font-semibold">To be confirmed</dd>
              </div>
              <div className="flex justify-between text-base">
                <dt className="font-bold">Subtotal (excluding delivery)</dt>
                <dd className="font-bold">{formatPkr(subtotal)}</dd>
              </div>
            </>
          )}
        </dl>
      </aside>
    </form>
  );
}
