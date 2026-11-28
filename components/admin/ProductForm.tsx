"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, inputClass } from "@/components/admin/StructuredDocForm";
import { GalleryPicker, MediaPicker } from "@/components/admin/MediaPicker";
import {
  btnPrimary,
  btnSecondary,
  Card,
  Loading,
  Notice,
  readJson,
  Toggle,
} from "@/components/admin/AdminUi";
import { apiFetch } from "@/lib/client-fetch";
import type { ProductRecord } from "@/lib/cms/types";
import type { SizeVariation } from "@/lib/commerce/size-variations";
import {
  findLinkedOptionGroup,
  mergeColourLinkedGroup,
  normalizeHexColour,
  type LinkedOption,
  type LinkedOptionGroup,
} from "@/lib/commerce/linked-options";
import {
  normalizeStoreDateString,
  storeTodayDateString,
} from "@/lib/store-time";
import { ProductRelationPicker } from "@/components/admin/ProductRelationPicker";

type VariationFormRow = {
  id: string;
  sku: string;
  sizeLabel: string;
  price: string;
  stockQuantity: string;
  enabled: boolean;
};

type ColourFormRow = {
  id: string;
  label: string;
  slug: string;
  hex: string;
  image: string;
  imageAlt: string;
  gallery: { src: string; alt: string }[];
  enabled: boolean;
};

type FormState = {
  name: string;
  slug: string;
  sku: string;
  status: ProductRecord["status"];
  categories: string;
  shortDescription: string;
  description: string;
  highlights: string;
  ageAllAges: boolean;
  ageMinMonths: string;
  ageMaxMonths: string;
  ageReviewed: boolean;
  regularPrice: string;
  salePrice: string;
  stockQuantity: string;
  available: boolean;
  featured: boolean;
  isNewArrival: boolean;
  arrivalDate: string;
  sizeVariations: VariationFormRow[];
  colourVariationsEnabled: boolean;
  colourGroupLabel: string;
  colourOptions: ColourFormRow[];
  images: { src: string; alt: string }[];
  seoTitle: string;
  seoDescription: string;
  seoOgImage: string;
  relatedProductIds: string[];
  upsellProductIds: string[];
  crossSellProductIds: string[];
};

function newVariationRow(): VariationFormRow {
  return {
    id: `sv_${crypto.randomUUID().replace(/-/g, "")}`,
    sku: "",
    sizeLabel: "",
    price: "",
    stockQuantity: "0",
    enabled: true,
  };
}

function newColourRow(): ColourFormRow {
  return {
    id: `co_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
    label: "",
    slug: "",
    hex: "",
    image: "",
    imageAlt: "",
    gallery: [],
    enabled: true,
  };
}

function colourRowsFromRecord(r: ProductRecord): ColourFormRow[] {
  const group = findLinkedOptionGroup(r.linkedOptionGroups, "colour");
  if (!group) return [];
  return group.options.map((opt) => ({
    id: opt.id || `co_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
    label: opt.label || "",
    slug: opt.slug || "",
    hex: opt.hex || "",
    image: opt.image || "",
    imageAlt: opt.imageAlt || "",
    gallery: (opt.gallery || []).map((g) => ({
      src: g.src,
      alt: g.alt || "",
    })),
    enabled: opt.enabled !== false,
  }));
}

const EMPTY: FormState = {
  name: "",
  slug: "",
  sku: "",
  status: "draft",
  categories: "",
  shortDescription: "",
  description: "",
  highlights: "",
  ageAllAges: false,
  ageMinMonths: "",
  ageMaxMonths: "",
  ageReviewed: false,
  regularPrice: "",
  salePrice: "",
  stockQuantity: "",
  available: true,
  featured: false,
  isNewArrival: false,
  arrivalDate: "",
  sizeVariations: [],
  colourVariationsEnabled: false,
  colourGroupLabel: "Colour",
  colourOptions: [],
  images: [],
  seoTitle: "",
  seoDescription: "",
  seoOgImage: "",
  relatedProductIds: [],
  upsellProductIds: [],
  crossSellProductIds: [],
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function fromRecord(r: ProductRecord): FormState {
  return {
    name: r.name,
    slug: r.slug,
    sku: r.sku || "",
    status: r.status,
    categories: r.categorySlugs.join(", "),
    shortDescription: r.shortDescription,
    description: r.description,
    highlights: (r.highlights || []).join("\n"),
    ageAllAges: Boolean(r.ageAllAges),
    ageMinMonths: r.ageMinMonths != null ? String(r.ageMinMonths) : "",
    ageMaxMonths: r.ageMaxMonths != null ? String(r.ageMaxMonths) : "",
    ageReviewed: Boolean(r.ageReviewed),
    regularPrice: r.pricing?.regularPrice != null ? String(r.pricing.regularPrice) : r.pricing?.price != null ? String(r.pricing.price) : "",
    salePrice: r.pricing?.salePrice != null ? String(r.pricing.salePrice) : "",
    stockQuantity: r.stockQuantity != null ? String(r.stockQuantity) : "",
    available: r.available,
    featured: r.featured,
    isNewArrival: Boolean(r.isNewArrival),
    arrivalDate: r.arrivalDate || "",
    sizeVariations: (r.sizeVariations || []).map((v) => ({
      id: v.id,
      sku: v.sku,
      sizeLabel: v.sizeLabel,
      price: String(v.price),
      stockQuantity: String(v.stockQuantity),
      enabled: v.enabled,
    })),
    colourVariationsEnabled: Boolean(r.colourVariationsEnabled),
    colourGroupLabel:
      findLinkedOptionGroup(r.linkedOptionGroups, "colour")?.label || "Colour",
    colourOptions: colourRowsFromRecord(r),
    images:
      r.images?.length > 0
        ? r.images.map((i) => ({ src: i.src, alt: i.alt || "" }))
        : r.image
          ? [{ src: r.image, alt: r.imageAlt || "" }]
          : [],
    seoTitle: r.seo?.title || "",
    seoDescription: r.seo?.description || "",
    seoOgImage: r.seo?.ogImage || "",
    relatedProductIds: r.relatedProductIds || [],
    upsellProductIds: r.upsellProductIds || [],
    crossSellProductIds: r.crossSellProductIds || [],
  };
}

function parsePrice(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const isNew = !productId;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [record, setRecord] = useState<ProductRecord | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function load() {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/cms/products/${encodeURIComponent(productId)}`);
      const data = await readJson<{ product?: ProductRecord }>(res);
      if (!res.ok || !data.product) throw new Error(data.error || "Failed to load product");
      setRecord(data.product);
      setForm(fromRecord(data.product));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load product");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    setError(null);
    setOk(null);
    if (!form.name.trim() || !form.slug.trim()) {
      setError("Name and slug are required.");
      return;
    }
    const regular = parsePrice(form.regularPrice);
    const sale = parsePrice(form.salePrice);
    if (Number.isNaN(regular) || Number.isNaN(sale)) {
      setError("Prices must be valid non-negative numbers.");
      return;
    }
    if (sale != null && regular != null && sale > regular) {
      setError("Sale price cannot be higher than the regular price.");
      return;
    }
    const categorySlugs = form.categories
      .split(",")
      .map((s) => slugify(s))
      .filter(Boolean);
    const onSale = sale != null;
    const price = onSale ? sale : regular;
    const pricing =
      price == null && regular == null
        ? null
        : {
            currency: record?.pricing?.currency || "PKR",
            price,
            regularPrice: regular,
            salePrice: sale,
            onSale,
          };
    const images = form.images.filter((i) => i.src.trim());
    const main = images[0];
    const ageMin = form.ageMinMonths.trim()
      ? Number(form.ageMinMonths.trim())
      : null;
    const ageMax = form.ageMaxMonths.trim()
      ? Number(form.ageMaxMonths.trim())
      : null;
    if (ageMin != null && (!Number.isFinite(ageMin) || ageMin < 0)) {
      setError("Minimum age must be a non-negative number of months.");
      return;
    }
    if (ageMax != null && (!Number.isFinite(ageMax) || ageMax < 0)) {
      setError("Maximum age must be a non-negative number of months.");
      return;
    }
    if (ageMin != null && ageMax != null && ageMax < ageMin) {
      setError("Maximum age cannot be less than minimum age.");
      return;
    }
    const sizeVariations: SizeVariation[] = form.sizeVariations
      .map((row) => {
        const prior = (record?.sizeVariations || []).find((v) => v.id === row.id);
        return {
          id: row.id,
          sku: row.sku.trim(),
          sizeLabel: row.sizeLabel.trim(),
          price: Number(row.price),
          // Preserve sale metadata from bulk-discount / prior CMS edits.
          compareAtPrice: prior?.compareAtPrice ?? null,
          stockQuantity: Number(row.stockQuantity),
          enabled: row.enabled,
        };
      })
      .filter(
        (v) =>
          v.sizeLabel &&
          v.sku &&
          Number.isFinite(v.price) &&
          v.price >= 0 &&
          Number.isFinite(v.stockQuantity) &&
          v.stockQuantity >= 0,
      );

    const stockQtyRaw = form.stockQuantity.trim();
    const stockQuantity =
      sizeVariations.length > 0
        ? null
        : stockQtyRaw === ""
          ? null
          : Number(stockQtyRaw);
    if (
      sizeVariations.length === 0 &&
      stockQtyRaw !== "" &&
      (!Number.isFinite(stockQuantity) || (stockQuantity as number) < 0)
    ) {
      setError("Simple-product stock must be a non-negative whole number, or blank.");
      return;
    }

    const colourOptions: LinkedOption[] = [];
    const seenColourSlugs = new Set<string>();
    for (const row of form.colourOptions) {
      const label = row.label.trim();
      const slug = slugify(row.slug);
      if (!label || !slug) {
        if (row.label.trim() || row.slug.trim()) {
          setError(
            "Each colour option needs both a customer-facing name and a linked product slug.",
          );
          return;
        }
        continue;
      }
      if (seenColourSlugs.has(slug)) {
        setError(`Duplicate colour linked slug “${slug}”.`);
        return;
      }
      seenColourSlugs.add(slug);
      const hexRaw = row.hex.trim();
      if (hexRaw && !normalizeHexColour(hexRaw)) {
        setError(
          `Invalid hex colour for “${label}”. Use #RGB or #RRGGBB, or leave blank.`,
        );
        return;
      }
      colourOptions.push({
        id: row.id,
        label,
        slug,
        hex: normalizeHexColour(hexRaw),
        image: row.image.trim() || null,
        imageAlt: row.imageAlt.trim() || null,
        gallery: row.gallery
          .filter((g) => g.src.trim())
          .map((g) => ({ src: g.src.trim(), alt: g.alt.trim() })),
        enabled: row.enabled,
      });
    }

    if (form.colourVariationsEnabled && colourOptions.filter((o) => o.enabled !== false).length < 2) {
      setError(
        "Enable colour variations only when at least two enabled colour options link to existing products.",
      );
      return;
    }

    const linkedOptionGroups = mergeColourLinkedGroup(
      record?.linkedOptionGroups || [],
      colourOptions.length
        ? {
            label: form.colourGroupLabel.trim() || "Colour",
            options: colourOptions,
          }
        : null,
    );

    const body = {
      name: form.name.trim(),
      slug: slugify(form.slug),
      sku: form.sku.trim() || null,
      status: form.status,
      categorySlugs,
      primaryCategorySlug: categorySlugs[0] ?? null,
      shortDescription: form.shortDescription,
      description: form.description,
      highlights: form.highlights
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 8),
      ageAllAges: form.ageAllAges,
      ageMinMonths: form.ageAllAges ? null : ageMin,
      ageMaxMonths: form.ageAllAges ? null : ageMax,
      ageReviewed: form.ageReviewed || form.ageAllAges || ageMin != null,
      pricing,
      // Preserve sale windows so ProductForm edits do not wipe bulk/rule schedules.
      saleStartsAt: record?.saleStartsAt ?? null,
      saleEndsAt: record?.saleEndsAt ?? null,
      available: form.available,
      featured: form.featured,
      isNewArrival: form.isNewArrival,
      arrivalDate: normalizeStoreDateString(form.arrivalDate),
      sizeVariations,
      colourVariationsEnabled: form.colourVariationsEnabled,
      linkedOptionGroups,
      stockQuantity:
        stockQuantity == null ? null : Math.floor(stockQuantity as number),
      image: main?.src || "",
      imageAlt: main?.alt || "",
      images,
      seo: {
        title: form.seoTitle,
        description: form.seoDescription,
        ogImage: form.seoOgImage,
      },
      relatedProductIds: form.relatedProductIds.filter((id) => id !== productId),
      upsellProductIds: form.upsellProductIds.filter((id) => id !== productId),
      crossSellProductIds: form.crossSellProductIds.filter(
        (id) => id !== productId,
      ),
    };

    setBusy(true);
    try {
      if (isNew) {
        const res = await apiFetch("/api/admin/cms/products", { method: "POST", json: body });
        const data = await readJson<{ product?: ProductRecord }>(res);
        if (!res.ok || !data.product) throw new Error(data.error || "Could not create product");
        router.push(`/admin/products/${encodeURIComponent(data.product.id)}`);
        return;
      }
      const res = await apiFetch(`/api/admin/cms/products/${encodeURIComponent(productId!)}`, {
        method: "PUT",
        json: { ...body, expectedStockVersion: record?.stockVersion },
      });
      const data = await readJson<{ product?: ProductRecord }>(res);
      if (!res.ok || !data.product) throw new Error(data.error || "Could not save product");
      setRecord(data.product);
      setForm(fromRecord(data.product));
      setOk("Product saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (!productId || !confirm("Archive this product? It will be hidden from the storefront.")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/cms/products/${encodeURIComponent(productId)}`, {
        method: "DELETE",
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "Could not archive");
      router.push("/admin/products");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not archive");
      setBusy(false);
    }
  }

  useEffect(() => {
    if (loading) return;
    const hash = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    if (!hash) return;
    const el = document.getElementById(hash);
    if (!el) return;
    const t = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [loading, productId]);

  const purchaseLinkedGroups: LinkedOptionGroup[] = (record?.linkedOptionGroups || []).filter(
    (g) => g.axis === "capacity" || g.axis === "flow",
  );

  if (loading) return <Loading />;

  return (
    <div className="space-y-5">
      <Link href="/admin/products" className="text-sm font-semibold text-pb-pink hover:underline">
        ← All products
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">
            {isNew ? "New product" : `Edit: ${record?.name || ""}`}
          </h2>
          {record ? (
            <p className="mt-1 text-xs text-slate-400">Last updated {new Date(record.updatedAt).toLocaleString()}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          {!isNew ? (
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void archive()}>
              Archive
            </button>
          ) : null}
          <button type="button" className={btnPrimary} disabled={busy} onClick={() => void save()}>
            {isNew ? "Create product" : "Save product"}
          </button>
        </div>
      </div>
      <Notice error={error} ok={ok} />

      <div id="basics" className="scroll-mt-24">
      <Card title="Basics">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => {
                set("name", e.target.value);
                if (!slugTouched) set("slug", slugify(e.target.value));
              }}
            />
          </Field>
          <Field label="Slug" hint="URL-friendly identifier.">
            <input
              className={inputClass}
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value);
              }}
            />
          </Field>
          <Field label="SKU">
            <input className={inputClass} value={form.sku} onChange={(e) => set("sku", e.target.value)} />
          </Field>
          <Field label="Status">
            <select
              className={inputClass}
              value={form.status}
              onChange={(e) => set("status", e.target.value as FormState["status"])}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Categories" hint="Comma-separated category slugs. The first is the primary category.">
              <input
                className={inputClass}
                placeholder="feeding, bottles"
                value={form.categories}
                onChange={(e) => set("categories", e.target.value)}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-6 md:col-span-2">
            <Toggle label="Available (in stock)" checked={form.available} onChange={(v) => set("available", v)} />
            <Toggle label="Featured on homepage" checked={form.featured} onChange={(v) => set("featured", v)} />
            <Toggle
              label="New arrival"
              checked={form.isNewArrival}
              onChange={(v) => {
                setForm((prev) => ({
                  ...prev,
                  isNewArrival: v,
                  arrivalDate:
                    v && !prev.arrivalDate.trim()
                      ? storeTodayDateString()
                      : prev.arrivalDate,
                }));
              }}
            />
          </div>
          <div className="md:col-span-2">
            <Field
              label="Arrival date"
              hint="Store calendar date (Asia/Karachi). Defaults to today the first time you enable New arrival; kept when you turn the flag off/on. Saved only when you click Save."
            >
              <input
                type="date"
                className={inputClass}
                value={form.arrivalDate}
                onChange={(e) => set("arrivalDate", e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Card>
      </div>

      <Card title="Description">
        <div className="grid gap-4">
          <Field label="Short description">
            <textarea
              rows={2}
              className={inputClass}
              value={form.shortDescription}
              onChange={(e) => set("shortDescription", e.target.value)}
            />
          </Field>
          <Field label="Full description">
            <textarea
              rows={8}
              className={inputClass}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>
          <Field
            label="Key highlights"
            hint="One bullet per line for the product page and Quick View. Leave blank to derive from the description."
          >
            <textarea
              rows={4}
              className={inputClass}
              placeholder={"Capacity: 240 ml\nSoft silicone\nMedium flow teat, 6M+"}
              value={form.highlights}
              onChange={(e) => set("highlights", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card title="Baby age suitability">
        <p className="mb-3 text-xs text-slate-500">
          Enter only verified manufacturer age markings. Leave blank when unknown —
          that is distinct from “all ages.” Do not infer from bottle capacity (ml),
          product name alone, or images.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-wrap gap-6 md:col-span-2">
            <Toggle
              label="Suitable for all ages"
              checked={form.ageAllAges}
              onChange={(v) =>
                setForm((f) => ({
                  ...f,
                  ageAllAges: v,
                  ageMinMonths: v ? "" : f.ageMinMonths,
                  ageMaxMonths: v ? "" : f.ageMaxMonths,
                  ageReviewed: v ? true : f.ageReviewed,
                }))
              }
            />
            <Toggle
              label="Age reviewed (skip auto-extract)"
              checked={form.ageReviewed}
              onChange={(v) => set("ageReviewed", v)}
            />
          </div>
          <Field
            label="Minimum age (months)"
            hint="Inclusive. Example: 6 for 6M+."
          >
            <input
              className={inputClass}
              inputMode="numeric"
              disabled={form.ageAllAges}
              value={form.ageMinMonths}
              onChange={(e) => set("ageMinMonths", e.target.value)}
              placeholder="e.g. 0"
            />
          </Field>
          <Field
            label="Maximum age (months)"
            hint="Inclusive. Leave empty for open-ended (e.g. 6M+)."
          >
            <input
              className={inputClass}
              inputMode="numeric"
              disabled={form.ageAllAges}
              value={form.ageMaxMonths}
              onChange={(e) => set("ageMaxMonths", e.target.value)}
              placeholder="optional"
            />
          </Field>
        </div>
      </Card>

      <Card title="Pricing (PKR)">
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Regular price"
            hint={
              form.sizeVariations.length
                ? "Base/display price. Each size row has its own sellable price."
                : undefined
            }
          >
            <input
              className={inputClass}
              inputMode="decimal"
              value={form.regularPrice}
              onChange={(e) => set("regularPrice", e.target.value)}
            />
          </Field>
          <Field label="Sale price" hint="Leave empty if not on sale.">
            <input
              className={inputClass}
              inputMode="decimal"
              value={form.salePrice}
              onChange={(e) => set("salePrice", e.target.value)}
            />
          </Field>
          <Field
            label="Tracked stock (simple products)"
            hint="Leave blank to keep untracked boolean availability. Ignored when size variations exist. Do not invent stock."
          >
            <input
              className={inputClass}
              inputMode="numeric"
              disabled={form.sizeVariations.length > 0}
              value={form.stockQuantity}
              onChange={(e) => set("stockQuantity", e.target.value)}
              placeholder="blank = untracked"
            />
          </Field>
        </div>
      </Card>

      <div id="size-variations" className="scroll-mt-24">
      <Card title="Size variations">
        <p className="mb-3 text-xs text-slate-500">
          Leave empty for a simple product. Add rows only when you have real size SKUs,
          prices, and stock — never invent catalog data. Each enabled size is sold
          separately at checkout.
        </p>
        <div className="space-y-3">
          {form.sizeVariations.map((row, index) => (
            <div
              key={row.id}
              className="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-6"
            >
              <Field label="Size label">
                <input
                  className={inputClass}
                  value={row.sizeLabel}
                  placeholder="0-3M"
                  onChange={(e) => {
                    const sizeLabel = e.target.value;
                    setForm((f) => {
                      const sizeVariations = [...f.sizeVariations];
                      sizeVariations[index] = { ...row, sizeLabel };
                      return { ...f, sizeVariations };
                    });
                  }}
                />
              </Field>
              <Field label="SKU">
                <input
                  className={inputClass}
                  value={row.sku}
                  onChange={(e) => {
                    const sku = e.target.value;
                    setForm((f) => {
                      const sizeVariations = [...f.sizeVariations];
                      sizeVariations[index] = { ...row, sku };
                      return { ...f, sizeVariations };
                    });
                  }}
                />
              </Field>
              <Field label="Price (PKR)">
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={row.price}
                  onChange={(e) => {
                    const price = e.target.value;
                    setForm((f) => {
                      const sizeVariations = [...f.sizeVariations];
                      sizeVariations[index] = { ...row, price };
                      return { ...f, sizeVariations };
                    });
                  }}
                />
              </Field>
              <Field label="Stock">
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={row.stockQuantity}
                  onChange={(e) => {
                    const stockQuantity = e.target.value;
                    setForm((f) => {
                      const sizeVariations = [...f.sizeVariations];
                      sizeVariations[index] = { ...row, stockQuantity };
                      return { ...f, sizeVariations };
                    });
                  }}
                />
              </Field>
              <div className="flex items-end pb-1">
                <Toggle
                  label="Enabled"
                  checked={row.enabled}
                  onChange={(enabled) => {
                    setForm((f) => {
                      const sizeVariations = [...f.sizeVariations];
                      sizeVariations[index] = { ...row, enabled };
                      return { ...f, sizeVariations };
                    });
                  }}
                />
              </div>
              <div className="flex items-end pb-1">
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      sizeVariations: f.sizeVariations.filter((_, i) => i !== index),
                    }))
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className={`${btnSecondary} mt-3`}
          onClick={() =>
            setForm((f) => ({
              ...f,
              sizeVariations: [...f.sizeVariations, newVariationRow()],
            }))
          }
        >
          Add size variation
        </button>
      </Card>
      </div>

      <div id="linked-options" className="scroll-mt-24">
      <Card title="Linked options (capacity / teat flow)">
        <p className="mb-3 text-xs text-slate-500">
          Capacity and teat flow are linked sibling products (navigate to another
          URL / SKU). They are applied with the catalog linking tools and shown
          here for reference. Colour options are edited in the section below —
          not a second stock database.
        </p>
        {purchaseLinkedGroups.length === 0 ? (
          <p className="text-sm text-slate-500">
            No capacity or teat flow links on this product.
          </p>
        ) : (
          <div className="space-y-3">
            {purchaseLinkedGroups.map((g) => (
              <div
                key={g.axis}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
              >
                <p className="text-sm font-semibold text-slate-800">
                  {g.label || (g.axis === "capacity" ? "Capacity" : "Teat Flow")}
                </p>
                <ul className="mt-2 space-y-1 text-sm text-slate-600">
                  {g.options.map((o) => (
                    <li key={`${g.axis}-${o.slug}`}>
                      <span className="font-medium text-slate-800">{o.label}</span>
                      <span className="text-slate-400"> → </span>
                      <Link
                        href={`/admin/products?q=${encodeURIComponent(o.slug)}`}
                        className="text-pb-pink hover:underline"
                      >
                        {o.slug}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
      </div>

      <div id="colour-variations" className="scroll-mt-24">
      <Card title="Colour variations">
        <p className="mb-3 text-xs text-slate-500">
          Links existing colourway products (same linked-options model as capacity
          / flow). Each colour keeps that sibling’s URL, SKU, price, and stock —
          including any size variations on the sibling. Does not invent colours
          from images. Leave the toggle off to author options without changing
          the storefront.
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Toggle
            label="Enable colour variations"
            checked={form.colourVariationsEnabled}
            onChange={(colourVariationsEnabled) =>
              set("colourVariationsEnabled", colourVariationsEnabled)
            }
          />
          <p className="text-xs text-slate-500">
            {form.colourVariationsEnabled
              ? "Storefront will show the colour selector when ≥2 enabled options are saved."
              : "Default off — saved colour data stays CMS-only (no PDP / Quick View / card selector)."}
          </p>
        </div>
        <div className="mb-4 max-w-sm">
          <Field label="Colour group label">
            <input
              className={inputClass}
              value={form.colourGroupLabel}
              onChange={(e) => set("colourGroupLabel", e.target.value)}
              placeholder="Colour"
            />
          </Field>
        </div>
        <div className="space-y-4">
          {form.colourOptions.map((row, index) => (
            <div
              key={row.id}
              className="rounded-xl border border-slate-200 bg-slate-50/40 p-3"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white"
                  title={row.hex || "No swatch"}
                  aria-hidden
                >
                  {row.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.image}
                      alt=""
                      className="h-full w-full object-contain"
                    />
                  ) : row.hex && normalizeHexColour(row.hex) ? (
                    <span
                      className="h-full w-full"
                      style={{ backgroundColor: normalizeHexColour(row.hex)! }}
                    />
                  ) : (
                    <span className="text-[9px] font-medium text-slate-400">
                      —
                    </span>
                  )}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  Colour {index + 1}
                  <span className="ml-2 font-normal text-slate-400">
                    id {row.id}
                  </span>
                </span>
                <div className="ml-auto flex flex-wrap gap-1">
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={index === 0}
                    onClick={() =>
                      setForm((f) => {
                        if (index === 0) return f;
                        const colourOptions = [...f.colourOptions];
                        const tmp = colourOptions[index - 1]!;
                        colourOptions[index - 1] = colourOptions[index]!;
                        colourOptions[index] = tmp;
                        return { ...f, colourOptions };
                      })
                    }
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    disabled={index >= form.colourOptions.length - 1}
                    onClick={() =>
                      setForm((f) => {
                        if (index >= f.colourOptions.length - 1) return f;
                        const colourOptions = [...f.colourOptions];
                        const tmp = colourOptions[index + 1]!;
                        colourOptions[index + 1] = colourOptions[index]!;
                        colourOptions[index] = tmp;
                        return { ...f, colourOptions };
                      })
                    }
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        colourOptions: f.colourOptions.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Colour name">
                  <input
                    className={inputClass}
                    value={row.label}
                    placeholder="e.g. Soft pink"
                    onChange={(e) => {
                      const label = e.target.value;
                      setForm((f) => {
                        const colourOptions = [...f.colourOptions];
                        colourOptions[index] = { ...row, label };
                        return { ...f, colourOptions };
                      });
                    }}
                  />
                </Field>
                <Field label="Linked product slug">
                  <input
                    className={inputClass}
                    value={row.slug}
                    placeholder="existing-product-slug"
                    onChange={(e) => {
                      const slug = e.target.value;
                      setForm((f) => {
                        const colourOptions = [...f.colourOptions];
                        colourOptions[index] = { ...row, slug };
                        return { ...f, colourOptions };
                      });
                    }}
                  />
                </Field>
                <Field label="Hex swatch (optional)">
                  <input
                    className={inputClass}
                    value={row.hex}
                    placeholder="#f4a7b9"
                    onChange={(e) => {
                      const hex = e.target.value;
                      setForm((f) => {
                        const colourOptions = [...f.colourOptions];
                        colourOptions[index] = { ...row, hex };
                        return { ...f, colourOptions };
                      });
                    }}
                  />
                </Field>
                <div className="flex items-end pb-1">
                  <Toggle
                    label="Enabled"
                    checked={row.enabled}
                    onChange={(enabled) => {
                      setForm((f) => {
                        const colourOptions = [...f.colourOptions];
                        colourOptions[index] = { ...row, enabled };
                        return { ...f, colourOptions };
                      });
                    }}
                  />
                </div>
              </div>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <MediaPicker
                  label="Colour image (optional)"
                  value={row.image}
                  alt={row.imageAlt}
                  hint="CMS preview only while colour variations stay disabled on the storefront."
                  onChange={({ src, alt }) => {
                    setForm((f) => {
                      const colourOptions = [...f.colourOptions];
                      colourOptions[index] = {
                        ...row,
                        image: src,
                        imageAlt: alt ?? row.imageAlt,
                      };
                      return { ...f, colourOptions };
                    });
                  }}
                />
                <GalleryPicker
                  label="Colour gallery (optional)"
                  images={row.gallery}
                  onChange={(gallery) => {
                    setForm((f) => {
                      const colourOptions = [...f.colourOptions];
                      colourOptions[index] = { ...row, gallery };
                      return { ...f, colourOptions };
                    });
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        {form.colourOptions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No colour options yet. Add linked colourway products when you are
            ready — the storefront stays unchanged until you enable the toggle.
          </p>
        ) : null}
        <button
          type="button"
          className={`${btnSecondary} mt-3`}
          onClick={() =>
            setForm((f) => ({
              ...f,
              colourOptions: [...f.colourOptions, newColourRow()],
            }))
          }
        >
          Add colour option
        </button>
      </Card>
      </div>

      <Card title="Images & gallery">
        <GalleryPicker
          label="Product images"
          images={form.images}
          onChange={(images) => set("images", images)}
        />
      </Card>

      <Card title="Product relationships">
        <p className="mb-3 text-xs text-slate-500">
          Explicit staff selections only — these power both the product page and
          cart. Leave empty when unsure; never invent links from category alone.
          Different colours, larger capacities, or faster flow are not automatic
          upgrades. Bottle↔teat pairs need verified linked options.
        </p>
        <div className="space-y-5">
          <ProductRelationPicker
            label="Related products"
            hint="PDP “Related products”. When empty, the storefront may fall back to shared categories (excluding upsell/cross-sell cards)."
            value={form.relatedProductIds}
            onChange={(relatedProductIds) => set("relatedProductIds", relatedProductIds)}
            excludeIds={productId ? [productId] : []}
          />
          <ProductRelationPicker
            label="Upsell products"
            hint="PDP “You may prefer” and cart alternatives. Replacements — not extras. Prefer same capacity/neck material alternatives when evidence exists."
            value={form.upsellProductIds}
            onChange={(upsellProductIds) => set("upsellProductIds", upsellProductIds)}
            excludeIds={productId ? [productId] : []}
          />
          <ProductRelationPicker
            label="Cross-sell products"
            hint="PDP “Pairs well with…” and cart “Pairs well with your picks”. Complementary products only."
            value={form.crossSellProductIds}
            onChange={(crossSellProductIds) =>
              set("crossSellProductIds", crossSellProductIds)
            }
            excludeIds={productId ? [productId] : []}
          />
        </div>
      </Card>

      <Card title="SEO">
        <div className="grid gap-4">
          <Field label="SEO title">
            <input className={inputClass} value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
          </Field>
          <Field label="Meta description">
            <textarea
              rows={2}
              className={inputClass}
              value={form.seoDescription}
              onChange={(e) => set("seoDescription", e.target.value)}
            />
          </Field>
          <MediaPicker
            label="Social / Open Graph image"
            value={form.seoOgImage}
            onChange={({ src }) => set("seoOgImage", src)}
            allowClear
          />
        </div>
      </Card>
    </div>
  );
}
