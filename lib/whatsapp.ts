import { siteConfig } from "@/content/site";

export type WhatsAppOrderLine = {
  name: string;
  sku?: string | null;
  variant?: string | null;
  quantity: number;
  unitPricePkr: number | null;
  productUrl: string;
};

function formatPrice(amount: number | null): string {
  if (amount == null || Number.isNaN(amount)) return "Price TBC";
  return `Rs ${Math.round(amount).toLocaleString("en-PK")}`;
}

/** Build a wa.me URL with a prefilled message. Never sends automatically. */
export function buildWhatsAppUrl(message: string, whatsappE164?: string): string {
  const digits = (whatsappE164 || siteConfig.contact.whatsapp.e164).replace(/\D/g, "");
  const phone = digits || siteConfig.contact.whatsapp.e164;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsAppMessage(line: WhatsAppOrderLine): string {
  const lines = [
    `Hello Pink Baby, I'd like to order:`,
    ``,
    `Product: ${line.name}`,
    line.sku ? `SKU: ${line.sku}` : null,
    line.variant ? `Option: ${line.variant}` : null,
    `Quantity: ${line.quantity}`,
    `Price: ${formatPrice(line.unitPricePkr)}`,
    `Link: ${line.productUrl}`,
    ``,
    `Please confirm availability and delivery.`,
  ];
  return lines.filter((l) => l !== null).join("\n");
}

export function productWhatsAppHref(line: WhatsAppOrderLine): string {
  return buildWhatsAppUrl(buildProductWhatsAppMessage(line));
}

export type WhatsAppSavedOrder = {
  reference: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  subtotalPkr?: number;
  totalPkr: number;
  shippingPkr: number;
  deliveryUnknown?: boolean;
  notes?: string | null;
  shippingJson?: string;
  items: Array<{
    productName: string;
    sku?: string | null;
    variantLabel?: string | null;
    quantity: number;
    lineTotalPkr: number;
  }>;
};

export function formatOrderPaymentMethod(method: string): string {
  switch (method) {
    case "order_request":
      return "Order request";
    case "cod":
      return "Cash on delivery";
    case "bank_transfer":
      return "Bank transfer";
    case "card_test":
      return "Card payment";
    default:
      return method.replace(/_/g, " ");
  }
}

export function formatOrderStatusLabel(status: string): string {
  switch (status) {
    case "pending_confirmation":
      return "Awaiting confirmation";
    case "confirmed":
      return "Confirmed";
    case "shipped":
      return "Shipped";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    default:
      return status.replace(/_/g, " ");
  }
}

export function formatPaymentStatusLabel(paymentStatus: string): string {
  switch (paymentStatus) {
    case "unpaid":
      return "Unpaid";
    case "pending_provider":
      return "Pending";
    case "awaiting_transfer":
      return "Awaiting transfer";
    case "paid":
      return "Paid";
    case "refunded":
      return "Refunded";
    default:
      return paymentStatus.replace(/_/g, " ");
  }
}

export function buildOrderWhatsAppMessage(order: WhatsAppSavedOrder): string {
  let addressLine: string | null = null;
  if (order.shippingJson) {
    try {
      const addr = JSON.parse(order.shippingJson) as {
        line1?: string;
        line2?: string;
        city?: string;
        province?: string;
      };
      const parts = [addr.line1, addr.line2, addr.city, addr.province]
        .map((p) => (p || "").trim())
        .filter(Boolean);
      if (parts.length > 0) addressLine = `Address: ${parts.join(", ")}`;
    } catch {
      // Ignore malformed shipping JSON
    }
  }

  const itemLines = order.items.map((item) => {
    const meta = [item.variantLabel, item.sku ? `SKU: ${item.sku}` : null]
      .filter(Boolean)
      .join(" · ");
    return `- ${item.productName}${meta ? ` (${meta})` : ""} x${item.quantity} — ${formatPrice(item.lineTotalPkr)}`;
  });

  const subtotal = order.subtotalPkr ?? order.totalPkr;
  const deliveryUnknown =
    order.deliveryUnknown ??
    (order.shippingPkr === 0 &&
      Boolean(order.notes?.includes("Shipping amount to be confirmed")));

  const pricingLines = deliveryUnknown
    ? [
        `Delivery charges: To be confirmed`,
        `Subtotal (excluding delivery): ${formatPrice(subtotal)}`,
      ]
    : [
        `Subtotal: ${formatPrice(subtotal)}`,
        `Delivery charges: ${formatPrice(order.shippingPkr)}`,
        `Total: ${formatPrice(order.totalPkr)}`,
      ];

  const lines = [
    `Hello Pink Baby, here are my order details:`,
    ``,
    `Order #: ${order.reference}`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    addressLine,
    `Payment: ${formatOrderPaymentMethod(order.paymentMethod)}`,
    ``,
    `Items:`,
    ...itemLines,
    ``,
    ...pricingLines,
  ];

  return lines.filter((l) => l !== null).join("\n");
}

export function orderWhatsAppHref(
  order: WhatsAppSavedOrder,
  whatsappE164?: string,
): string {
  return buildWhatsAppUrl(buildOrderWhatsAppMessage(order), whatsappE164);
}
