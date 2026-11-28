/**
 * Legacy selected-product discount writer (mutates product.pricing.salePrice /
 * variation.compareAtPrice). The Products CMS UI no longer exposes this —
 * assign discounts via Discount Rules targeting instead.
 *
 * Kept for audit/history and existing tests. Do not call from new admin UX
 * without an explicit migration that reports and reverses stored sale values.
 */
import { createHash } from "node:crypto";
import { writeAudit } from "@/lib/cms/audit";
import {
  getCmsProductById,
  updateCmsProduct,
} from "@/lib/cms/products";
import {
  productHasSizeVariations,
  variationIsDiscounted,
  type SizeVariation,
} from "@/lib/commerce/size-variations";
import { normalizeStoreDateString } from "@/lib/store-time";

export type BulkDiscountTarget = {
  productId: string;
  variationId?: string | null;
};

export type BulkDiscountMode = {
  type: "percent" | "fixed";
  value: number;
  startsOn?: string | null;
  endsOn?: string | null;
};

export type BulkDiscountPreviewLine = {
  productId: string;
  productName: string;
  variationId: string | null;
  sizeLabel: string | null;
  sku: string | null;
  currentPrice: number | null;
  proposedPrice: number | null;
  status: "apply" | "skip";
  reason?: string;
};

export type BulkDiscountPreview = {
  previewToken: string;
  lines: BulkDiscountPreviewLine[];
  applicableCount: number;
  skippedCount: number;
  mode: BulkDiscountMode;
  /** Set on apply responses: how many targets were written. */
  appliedCount?: number;
};

function previewTokenFor(
  mode: BulkDiscountMode,
  lines: BulkDiscountPreviewLine[],
): string {
  const payload = {
    mode: {
      type: mode.type,
      value: mode.value,
      startsOn: mode.startsOn ?? null,
      endsOn: mode.endsOn ?? null,
    },
    lines: lines.map((l) => ({
      productId: l.productId,
      variationId: l.variationId,
      currentPrice: l.currentPrice,
      proposedPrice: l.proposedPrice,
      status: l.status,
      reason: l.reason || null,
    })),
  };
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function computeProposed(
  current: number,
  mode: BulkDiscountMode,
): { price: number | null; error?: string } {
  if (!Number.isFinite(current) || current < 0) {
    return { price: null, error: "Invalid current price." };
  }
  const value = mode.value;
  if (!Number.isFinite(value)) {
    return { price: null, error: "Invalid discount value." };
  }
  let proposed: number;
  if (mode.type === "percent") {
    if (value <= 0 || value >= 100) {
      return { price: null, error: "Percent discount must be between 1 and 99." };
    }
    proposed = Math.round(current * (1 - value / 100));
  } else {
    if (value <= 0) {
      return { price: null, error: "Fixed discount must be greater than 0." };
    }
    if (value >= current) {
      return {
        price: null,
        error: "Fixed discount must be less than the current price.",
      };
    }
    proposed = Math.round(current - value);
  }
  if (!Number.isFinite(proposed) || proposed < 0) {
    return { price: null, error: "Proposed price cannot be negative." };
  }
  if (proposed >= current) {
    return {
      price: null,
      error: "Proposed price must be lower than the current price.",
    };
  }
  return { price: proposed };
}

function simpleAlreadyDiscounted(product: NonNullable<ReturnType<typeof getCmsProductById>>): boolean {
  const p = product.pricing;
  if (!p) return false;
  return Boolean(p.onSale && p.salePrice != null);
}

function currentSimplePrice(
  product: NonNullable<ReturnType<typeof getCmsProductById>>,
): number | null {
  const p = product.pricing;
  if (!p) return null;
  const regular =
    p.regularPrice != null && Number.isFinite(p.regularPrice)
      ? Math.round(p.regularPrice)
      : null;
  const price =
    p.price != null && Number.isFinite(p.price) ? Math.round(p.price) : null;
  return regular ?? price;
}

export function previewBulkDiscount(
  targets: BulkDiscountTarget[],
  mode: BulkDiscountMode,
): BulkDiscountPreview {
  if (!Array.isArray(targets) || targets.length === 0) {
    throw Object.assign(new Error("Select at least one product or variation."), {
      status: 400,
    });
  }
  const startsOn = normalizeStoreDateString(mode.startsOn ?? null);
  const endsOn = normalizeStoreDateString(mode.endsOn ?? null);
  if (startsOn && endsOn && endsOn < startsOn) {
    throw Object.assign(new Error("End date must be on or after start date."), {
      status: 400,
    });
  }
  const normalizedMode: BulkDiscountMode = {
    type: mode.type,
    value: mode.value,
    startsOn,
    endsOn,
  };

  const lines: BulkDiscountPreviewLine[] = [];
  const seen = new Set<string>();

  for (const target of targets) {
    const productId = String(target.productId || "").trim();
    const variationId = target.variationId?.trim() || null;
    const key = `${productId}::${variationId || ""}`;
    if (!productId || seen.has(key)) continue;
    seen.add(key);

    const product = getCmsProductById(productId);
    if (!product) {
      lines.push({
        productId,
        productName: productId,
        variationId,
        sizeLabel: null,
        sku: null,
        currentPrice: null,
        proposedPrice: null,
        status: "skip",
        reason: "Product not found.",
      });
      continue;
    }

    const hasSizes = productHasSizeVariations(product.sizeVariations);

    if (hasSizes) {
      if (!variationId) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId: null,
          sizeLabel: null,
          sku: product.sku,
          currentPrice: null,
          proposedPrice: null,
          status: "skip",
          reason: "Select a size variation for this product.",
        });
        continue;
      }
      const row = product.sizeVariations.find((v) => v.id === variationId);
      if (!row) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId,
          sizeLabel: null,
          sku: null,
          currentPrice: null,
          proposedPrice: null,
          status: "skip",
          reason: "Variation not found.",
        });
        continue;
      }
      if (variationIsDiscounted(row)) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId: row.id,
          sizeLabel: row.sizeLabel,
          sku: row.sku,
          currentPrice: row.price,
          proposedPrice: null,
          status: "skip",
          reason: "Variation already discounted; stacking is not allowed.",
        });
        continue;
      }
      const { price: proposed, error } = computeProposed(row.price, normalizedMode);
      if (proposed == null) {
        lines.push({
          productId: product.id,
          productName: product.name,
          variationId: row.id,
          sizeLabel: row.sizeLabel,
          sku: row.sku,
          currentPrice: row.price,
          proposedPrice: null,
          status: "skip",
          reason: error || "Cannot apply discount.",
        });
        continue;
      }
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: row.id,
        sizeLabel: row.sizeLabel,
        sku: row.sku,
        currentPrice: row.price,
        proposedPrice: proposed,
        status: "apply",
      });
      continue;
    }

    if (variationId) {
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId,
        sizeLabel: null,
        sku: product.sku,
        currentPrice: null,
        proposedPrice: null,
        status: "skip",
        reason: "Product has no size variations.",
      });
      continue;
    }

    if (simpleAlreadyDiscounted(product)) {
      const current = currentSimplePrice(product);
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: null,
        sizeLabel: null,
        sku: product.sku,
        currentPrice: current,
        proposedPrice: null,
        status: "skip",
        reason: "Product already on sale; stacking is not allowed.",
      });
      continue;
    }

    const current = currentSimplePrice(product);
    if (current == null) {
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: null,
        sizeLabel: null,
        sku: product.sku,
        currentPrice: null,
        proposedPrice: null,
        status: "skip",
        reason: "Missing or invalid regular price.",
      });
      continue;
    }

    const { price: proposed, error } = computeProposed(current, normalizedMode);
    if (proposed == null) {
      lines.push({
        productId: product.id,
        productName: product.name,
        variationId: null,
        sizeLabel: null,
        sku: product.sku,
        currentPrice: current,
        proposedPrice: null,
        status: "skip",
        reason: error || "Cannot apply discount.",
      });
      continue;
    }

    lines.push({
      productId: product.id,
      productName: product.name,
      variationId: null,
      sizeLabel: null,
      sku: product.sku,
      currentPrice: current,
      proposedPrice: proposed,
      status: "apply",
    });
  }

  return {
    previewToken: previewTokenFor(normalizedMode, lines),
    lines,
    applicableCount: lines.filter((l) => l.status === "apply").length,
    skippedCount: lines.filter((l) => l.status === "skip").length,
    mode: normalizedMode,
  };
}

export function applyBulkDiscount(
  targets: BulkDiscountTarget[],
  mode: BulkDiscountMode,
  previewToken: string,
  actorId: string,
): BulkDiscountPreview {
  const preview = previewBulkDiscount(targets, mode);
  if (preview.previewToken !== previewToken) {
    throw Object.assign(
      new Error("Discount preview is stale. Run preview again before applying."),
      { status: 409 },
    );
  }
  if (preview.applicableCount === 0) {
    throw Object.assign(new Error("No eligible discounts to apply."), {
      status: 400,
    });
  }

  const startsOn = preview.mode.startsOn ?? null;
  const endsOn = preview.mode.endsOn ?? null;
  const applied: BulkDiscountPreviewLine[] = [];
  const skipped: BulkDiscountPreviewLine[] = [...preview.lines.filter((l) => l.status === "skip")];

  // Revalidate each apply line against live DB (never trust preview alone).
  for (const line of preview.lines) {
    if (line.status !== "apply" || line.proposedPrice == null || line.currentPrice == null) {
      continue;
    }
    const product = getCmsProductById(line.productId);
    if (!product) {
      skipped.push({ ...line, status: "skip", reason: "Product not found on apply." });
      continue;
    }

    if (line.variationId) {
      const live = product.sizeVariations.find((v) => v.id === line.variationId);
      if (!live) {
        skipped.push({ ...line, status: "skip", reason: "Variation missing on apply." });
        continue;
      }
      if (variationIsDiscounted(live) || live.price !== line.currentPrice) {
        skipped.push({
          ...line,
          status: "skip",
          reason: "Variation price changed or already discounted since preview.",
        });
        continue;
      }
      const nextVariations: SizeVariation[] = product.sizeVariations.map((v) =>
        v.id === live.id
          ? {
              ...v,
              compareAtPrice: live.price,
              price: line.proposedPrice!,
              stockQuantity: v.stockQuantity,
            }
          : v,
      );
      updateCmsProduct(product.id, {
        sizeVariations: nextVariations,
        saleStartsAt: startsOn,
        saleEndsAt: endsOn,
      }, actorId);
      applied.push(line);
      continue;
    }

    if (simpleAlreadyDiscounted(product)) {
      skipped.push({
        ...line,
        status: "skip",
        reason: "Product already on sale since preview.",
      });
      continue;
    }
    const livePrice = currentSimplePrice(product);
    if (livePrice == null || livePrice !== line.currentPrice) {
      skipped.push({
        ...line,
        status: "skip",
        reason: "Product price changed since preview.",
      });
      continue;
    }

    const regular = livePrice;
    updateCmsProduct(
      product.id,
      {
        pricing: {
          currency: product.pricing?.currency || "PKR",
          regularPrice: regular,
          salePrice: line.proposedPrice,
          price: line.proposedPrice,
          onSale: true,
        },
        saleStartsAt: startsOn,
        saleEndsAt: endsOn,
      },
      actorId,
    );
    applied.push(line);
  }

  writeAudit({
    actorId,
    action: "product.bulk_discount",
    entityType: "product",
    entityId: "bulk",
    meta: {
      mode: preview.mode,
      applied: applied.map((l) => ({
        productId: l.productId,
        variationId: l.variationId,
        currentPrice: l.currentPrice,
        proposedPrice: l.proposedPrice,
      })),
      skipped: skipped.map((l) => ({
        productId: l.productId,
        variationId: l.variationId,
        reason: l.reason || null,
      })),
    },
  });

  if (applied.length === 0) {
    throw Object.assign(
      new Error("No discounts applied — eligibility changed. Preview again."),
      { status: 409 },
    );
  }

  const after = previewBulkDiscount(targets, mode);
  return {
    ...after,
    appliedCount: applied.length,
    lines: [
      ...applied.map((l) => ({ ...l, status: "apply" as const, reason: "Applied." })),
      ...skipped,
    ],
    applicableCount: applied.length,
    skippedCount: skipped.length,
  };
}
