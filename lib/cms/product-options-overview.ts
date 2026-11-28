/**
 * CMS overview of purchase options and specification attributes.
 * Aggregates existing sizeVariations + linkedOptionGroups (+ legacy attributes).
 * Does not invent options or create a parallel variation store.
 */

import type { ProductRecord } from "@/lib/cms/types";
import type { LinkedOptionAxis } from "@/lib/commerce/linked-options";
import { findLinkedOptionGroup } from "@/lib/commerce/linked-options";
import { listCmsProducts } from "@/lib/cms/products";

export type OptionKind = "linked_product" | "sellable_sku" | "specification";

export type OverviewValue = {
  label: string;
  productCount: number;
  /** Colour option metadata (when present). */
  hex?: string | null;
  enabled?: boolean;
};

export type OverviewProductRow = {
  id: string;
  name: string;
  sku: string | null;
  slug: string;
  image: string | null;
  status: ProductRecord["status"];
  /** Human summary of configured values on this product. */
  valuesSummary: string;
  /** Colour storefront gate (colour axis only). */
  colourVariationsEnabled?: boolean;
  /** Per-value enabled flags for colour rows on this product. */
  colourOptionStates?: { label: string; enabled: boolean; hex: string | null }[];
  manageHref: string;
  manageSection: string;
};

export type OverviewGroup = {
  key: string;
  name: string;
  kind: OptionKind;
  description: string;
  productCount: number;
  values: OverviewValue[];
  products: OverviewProductRow[];
};

const AXIS_LABEL: Record<LinkedOptionAxis | "size", string> = {
  capacity: "Capacity",
  flow: "Teat Flow",
  colour: "Colour",
  size: "Size",
};

const AXIS_SECTION: Record<LinkedOptionAxis | "size", string> = {
  capacity: "linked-options",
  flow: "linked-options",
  colour: "colour-variations",
  size: "size-variations",
};

function productManageHref(
  productId: string,
  section: string,
): string {
  return `/admin/products/${encodeURIComponent(productId)}#${section}`;
}

function uniqPush(list: string[], value: string) {
  if (!list.includes(value)) list.push(value);
}

/**
 * Build overview groups from the live CMS catalog (read-only aggregate).
 */
export function buildProductOptionsOverview(
  products: ProductRecord[] = listCmsProducts({ includeArchived: true }),
): OverviewGroup[] {
  type Acc = {
    key: string;
    name: string;
    kind: OptionKind;
    description: string;
    section: string;
    valueMap: Map<string, OverviewValue>;
    products: OverviewProductRow[];
  };

  const groups = new Map<string, Acc>();

  function ensure(
    key: string,
    name: string,
    kind: OptionKind,
    description: string,
    section: string,
  ): Acc {
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        name,
        kind,
        description,
        section,
        valueMap: new Map(),
        products: [],
      };
      groups.set(key, g);
    }
    return g;
  }

  for (const p of products) {
    // --- Sellable size SKUs ---
    const sizes = p.sizeVariations || [];
    if (sizes.length > 0) {
      const g = ensure(
        "size",
        AXIS_LABEL.size,
        "sellable_sku",
        "Sellable SKU rows on this product (own price and stock). Not linked sibling products.",
        AXIS_SECTION.size,
      );
      const labels: string[] = [];
      for (const v of sizes) {
        const label = v.sizeLabel;
        uniqPush(labels, label);
        const cur = g.valueMap.get(label) || {
          label,
          productCount: 0,
          enabled: v.enabled !== false,
        };
        cur.productCount += 1;
        if (v.enabled === false) cur.enabled = false;
        g.valueMap.set(label, cur);
      }
      g.products.push({
        id: p.id,
        name: p.name,
        sku: p.sku,
        slug: p.slug,
        image: p.image || null,
        status: p.status,
        valuesSummary: sizes
          .map(
            (v) =>
              `${v.sizeLabel}${v.enabled === false ? " (disabled)" : ""} · ${v.sku}`,
          )
          .join(", "),
        manageHref: productManageHref(p.id, AXIS_SECTION.size),
        manageSection: "Size variations",
      });
    }

    // --- Linked product axes (capacity / flow / colour) ---
    for (const axis of ["capacity", "flow", "colour"] as LinkedOptionAxis[]) {
      const group = findLinkedOptionGroup(p.linkedOptionGroups, axis);
      if (!group || group.options.length === 0) continue;
      const g = ensure(
        axis,
        AXIS_LABEL[axis] || group.label,
        "linked_product",
        axis === "colour"
          ? "Linked colourway products (sibling URLs/SKUs/stock). Storefront selector stays off until Enable colour variations is on."
          : "Linked sibling products — selecting an option navigates to that product’s URL. Stock stays on each sibling.",
        AXIS_SECTION[axis],
      );
      const labels: string[] = [];
      const colourStates: OverviewProductRow["colourOptionStates"] = [];
      for (const opt of group.options) {
        const label = opt.label;
        uniqPush(labels, label);
        const cur = g.valueMap.get(label) || {
          label,
          productCount: 0,
          hex: opt.hex ?? null,
          enabled: opt.enabled !== false,
        };
        cur.productCount += 1;
        if (opt.hex) cur.hex = opt.hex;
        if (opt.enabled === false) cur.enabled = false;
        g.valueMap.set(label, cur);
        if (axis === "colour") {
          colourStates.push({
            label,
            enabled: opt.enabled !== false,
            hex: opt.hex ?? null,
          });
        }
      }
      g.products.push({
        id: p.id,
        name: p.name,
        sku: p.sku,
        slug: p.slug,
        image: p.image || null,
        status: p.status,
        valuesSummary: group.options
          .map(
            (o) =>
              `${o.label}${o.enabled === false ? " (disabled)" : ""}`,
          )
          .join(", "),
        colourVariationsEnabled:
          axis === "colour" ? Boolean(p.colourVariationsEnabled) : undefined,
        colourOptionStates: axis === "colour" ? colourStates : undefined,
        manageHref: productManageHref(p.id, AXIS_SECTION[axis]),
        manageSection:
          axis === "colour"
            ? "Colour variations"
            : axis === "capacity"
              ? "Linked options (capacity)"
              : "Linked options (teat flow)",
      });
    }

    // --- Legacy WooCommerce-style attributes (specs / rare variation attrs) ---
    for (const a of p.attributes || []) {
      const name = String(a.name || "").trim();
      if (!name) continue;
      const taxonomy = String(a.taxonomy || "").trim();
      const key = `attr:${taxonomy || name.toLowerCase()}`;
      const kind: OptionKind = a.hasVariations
        ? "sellable_sku"
        : "specification";
      const g = ensure(
        key,
        name,
        kind,
        a.hasVariations
          ? "Legacy attribute marked for variants (prefer sizeVariations / linked options for new work)."
          : "Specification / material attribute — not a purchase selector.",
        "basics",
      );
      for (const term of a.terms || []) {
        const label = String(term).trim();
        if (!label) continue;
        const cur = g.valueMap.get(label) || { label, productCount: 0 };
        cur.productCount += 1;
        g.valueMap.set(label, cur);
      }
      g.products.push({
        id: p.id,
        name: p.name,
        sku: p.sku,
        slug: p.slug,
        image: p.image || null,
        status: p.status,
        valuesSummary: (a.terms || []).join(", ") || "—",
        manageHref: productManageHref(p.id, "basics"),
        manageSection: "Product details",
      });
    }
  }

  const order = ["capacity", "size", "flow", "colour"];
  const out = [...groups.values()].map((g) => ({
    key: g.key,
    name: g.name,
    kind: g.kind,
    description: g.description,
    productCount: g.products.length,
    values: [...g.valueMap.values()].sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { numeric: true }),
    ),
    products: g.products.sort((a, b) => a.name.localeCompare(b.name)),
  }));

  out.sort((a, b) => {
    const ai = order.indexOf(a.key);
    const bi = order.indexOf(b.key);
    if (ai >= 0 || bi >= 0) {
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    }
    if (a.kind !== b.kind) {
      const kindOrder = { linked_product: 0, sellable_sku: 1, specification: 2 };
      return kindOrder[a.kind] - kindOrder[b.kind];
    }
    return a.name.localeCompare(b.name);
  });

  return out;
}
