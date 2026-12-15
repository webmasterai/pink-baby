import type { Metadata } from "next";
import Link from "next/link";
import { OrderLineText } from "@/components/order/OrderLineText";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatPkr } from "@/content/catalog";
import { getSiteContent } from "@/lib/cms/site-content";
import { trackOrder } from "@/lib/commerce/orders";
import { getConfiguredShippingPkr } from "@/lib/commerce/settings";
import {
  formatOrderPaymentMethod,
  formatOrderStatusLabel,
  formatPaymentStatusLabel,
  orderWhatsAppHref,
} from "@/lib/whatsapp";

type Props = {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ token?: string }>;
};

export const metadata: Metadata = {
  title: "Order confirmation",
};

export default async function ConfirmationPage({ params, searchParams }: Props) {
  const { ref } = await params;
  const { token } = await searchParams;
  const reference = decodeURIComponent(ref).toUpperCase();

  const order = token ? trackOrder(reference, "", token) : null;

  if (!order) {
    return (
      <div className="pb-container py-12 md:py-16">
        <PageHeader
          title="Order received"
          description={`If you just placed order ${reference}, keep your confirmation link or track it with the email/phone used at checkout.`}
        />
        <div className="flex flex-wrap gap-3">
          <Link href="/order-tracking" className="pb-btn pb-btn-primary inline-flex">
            Track order
          </Link>
          <Link href="/" className="pb-btn pb-btn-outline inline-flex">
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  const site = getSiteContent();
  const deliveryUnknown =
    order.shippingPkr === 0 &&
    (getConfiguredShippingPkr() == null ||
      Boolean(order.notes?.includes("Shipping amount to be confirmed")));
  const waOrderHref = orderWhatsAppHref(
    { ...order, deliveryUnknown },
    site.contact.whatsapp.e164,
  );

  return (
    <div className="pb-container py-10 md:py-12">
      <PageHeader
        title="Thank you"
        description={`Order ${order.reference}: Your order request has been received. Our team will contact you to confirm availability, delivery charges, and payment details.`}
      />
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-pb-border bg-white p-6">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
          <p className="text-sm font-semibold text-pb-charcoal">
            For a faster response, send your order details on WhatsApp.
          </p>
          <a
            href={waOrderHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1ebe5d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="currentColor">
              <path d="M12.04 2c-5.5 0-9.96 4.45-9.96 9.94 0 1.75.46 3.45 1.34 4.95L2 22l5.28-1.38a9.94 9.94 0 0 0 4.76 1.21h.01c5.5 0 9.96-4.45 9.96-9.94C22.01 6.45 17.55 2 12.04 2zm5.79 14.13c-.24.68-1.4 1.24-1.93 1.32-.49.07-1.12.1-1.81-.11-.42-.13-.95-.31-1.64-.61-2.89-1.25-4.77-4.16-4.92-4.35-.14-.19-1.18-1.57-1.18-3 0-1.42.74-2.12 1-2.41.26-.29.57-.36.76-.36h.55c.17 0 .4-.02.62.47.24.54.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.57.17.28.75 1.23 1.61 2 .1.99 1.99 1.83 2.3 1.97.31.14.49.12.67-.07.18-.19.77-.9.98-1.21.21-.31.42-.26.71-.16.29.1 1.84.87 2.15 1.03.31.16.52.24.6.37.07.13.07.76-.17 1.44z" />
            </svg>
            Send Order Details
          </a>
        </div>
        <p>
          <span className="font-semibold">Status:</span>{" "}
          {formatOrderStatusLabel(order.status)}
        </p>
        <p>
          <span className="font-semibold">Payment:</span>{" "}
          {formatOrderPaymentMethod(order.paymentMethod)} ·{" "}
          {formatPaymentStatusLabel(order.paymentStatus)}
        </p>
        {deliveryUnknown ? (
          <>
            <p>
              <span className="font-semibold">Delivery charges:</span> To be confirmed
            </p>
            <p>
              <span className="font-semibold">Subtotal (excluding delivery):</span>{" "}
              {formatPkr(order.subtotalPkr)}
            </p>
          </>
        ) : (
          <>
            <p>
              <span className="font-semibold">Subtotal:</span>{" "}
              {formatPkr(order.subtotalPkr)}
            </p>
            <p>
              <span className="font-semibold">Delivery charges:</span>{" "}
              {formatPkr(order.shippingPkr)}
            </p>
            <p>
              <span className="font-semibold">Total:</span>{" "}
              {formatPkr(order.totalPkr)}
            </p>
          </>
        )}
        <ul className="divide-y divide-pb-border text-sm">
          {order.items.map((item, i) => (
            <li key={`${item.productId}-${i}`} className="flex justify-between gap-3 py-2">
              <OrderLineText
                productName={item.productName}
                quantity={item.quantity}
                sku={item.sku}
                variantLabel={item.variantLabel}
                buyerBabyAge={item.buyerBabyAge}
              />
              <span className="shrink-0">{formatPkr(item.lineTotalPkr)}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-pb-muted">
          Questions? WhatsApp{" "}
          <a href={site.contact.whatsapp.href} className="font-semibold text-pb-pink">
            {site.contact.whatsapp.display}
          </a>{" "}
          or call{" "}
          <a href={site.contact.call.href} className="font-semibold text-pb-pink">
            {site.contact.call.display}
          </a>
          .
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/order-tracking" className="pb-btn pb-btn-outline">
            Track order
          </Link>
          <Link href="/" className="pb-btn pb-btn-primary">
            Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
