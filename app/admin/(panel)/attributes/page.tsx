"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Card,
  Loading,
  Notice,
  PageHead,
  btnPrimary,
  btnSecondary,
  btnSmall,
  readJson,
  tableWrap,
  tdClass,
  thClass,
  Toggle,
} from "@/components/admin/AdminUi";
import { Field, inputClass } from "@/components/admin/StructuredDocForm";
import { apiFetch } from "@/lib/client-fetch";
import type { SizeVariation } from "@/lib/commerce/size-variations";
import { normalizeSizeVariations } from "@/lib/commerce/size-variations";

type ProductListRow = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  status: string;
  available: boolean;
  image?: string;
  imageAlt?: string;
  price: number | null;
  sizeVariations?: {
    id: string;
    sizeLabel: string;
    sku: string;
    price?: number | null;
    stockQuantity: number;
    enabled: boolean;
  }[];
};

type VariationDraft = {
  id: string;
  sizeLabel: string;
  sku: string;
  price: string;
  stockQuantity: string;
  enabled: boolean;
};

function newDraftRow(partial?: Partial<VariationDraft>): VariationDraft {
  return {
    id: partial?.id || `sv_${crypto.randomUUID().replace(/-/g, "")}`,
    sizeLabel: partial?.sizeLabel || "",
    sku: partial?.sku || "",
    price: partial?.price || "",
    stockQuantity: partial?.stockQuantity ?? "0",
    enabled: partial?.enabled !== false,
  };
}

function draftsFromVariations(rows: SizeVariation[]): VariationDraft[] {
  return rows.map((v) =>
    newDraftRow({
      id: v.id,
      sizeLabel: v.sizeLabel,
      sku: v.sku,
      price: String(v.price),
      stockQuantity: String(v.stockQuantity),
      enabled: v.enabled,
    }),
  );
}

function ProductThumb({ src, alt }: { src?: string; alt: string }) {
  return (
    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-contain p-0.5"
          loading="lazy"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-[9px] font-medium uppercase text-slate-400">
          No img
        </span>
      )}
    </span>
  );
}

export default function AdminSizePriceVariationsPage() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [products, setProducts] = useState<ProductListRow[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [stockVersion, setStockVersion] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<VariationDraft[]>([]);
  const [loadBusy, setLoadBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editorOk, setEditorOk] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const loadList = useCallback(async () => {
    setListError(null);
    try {
      const params = new URLSearchParams();
      if (debounced) params.set("q", debounced);
      params.set("archived", "1");
      const res = await apiFetch(`/api/admin/cms/products?${params.toString()}`);
      const data = await readJson<{ products?: ProductListRow[]; error?: string }>(
        res,
      );
      if (!res.ok || !data.products) {
        throw new Error(data.error || "Failed to load products");
      }
      setProducts(data.products);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Failed to load products");
      setProducts([]);
    }
  }, [debounced]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const filtered = useMemo(() => {
    if (!products) return [];
    return products;
  }, [products]);

  async function openEditor(productId: string) {
    setEditorError(null);
    setEditorOk(null);
    setLoadBusy(true);
    setEditingId(productId);
    try {
      const res = await apiFetch(
        `/api/admin/cms/products/${encodeURIComponent(productId)}`,
      );
      const data = await readJson<{
        product?: {
          id: string;
          name: string;
          stockVersion: number;
          sizeVariations?: SizeVariation[];
        };
        error?: string;
      }>(res);
      if (!res.ok || !data.product) {
        throw new Error(data.error || "Failed to load product");
      }
      setEditingName(data.product.name);
      setStockVersion(data.product.stockVersion);
      setDrafts(draftsFromVariations(data.product.sizeVariations || []));
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : "Failed to load");
      setEditingId(null);
    } finally {
      setLoadBusy(false);
    }
  }

  function closeEditor() {
    setEditingId(null);
    setDrafts([]);
    setEditorError(null);
    setEditorOk(null);
    setStockVersion(null);
  }

  async function saveVariations() {
    if (!editingId || stockVersion == null) return;
    setEditorError(null);
    setEditorOk(null);
    setSaveBusy(true);
    try {
      const normalized = normalizeSizeVariations(
        drafts.map((d) => ({
          id: d.id,
          sizeLabel: d.sizeLabel,
          sku: d.sku,
          price: d.price,
          stockQuantity: d.stockQuantity,
          enabled: d.enabled,
        })),
      );
      // Surface incomplete rows that normalize dropped.
      const incomplete = drafts.filter((d) => {
        const label = d.sizeLabel.trim();
        const sku = d.sku.trim();
        const price = Number(d.price);
        return (
          Boolean(label || sku || d.price.trim()) &&
          (!label || !sku || !Number.isFinite(price) || price < 0)
        );
      });
      if (incomplete.length) {
        throw new Error(
          "Each size needs a label, SKU, and non-negative regular price (PKR).",
        );
      }

      const res = await apiFetch(
        `/api/admin/cms/products/${encodeURIComponent(editingId)}`,
        {
          method: "PUT",
          json: {
            sizeVariations: normalized,
            expectedStockVersion: stockVersion,
          },
        },
      );
      const data = await readJson<{
        product?: {
          stockVersion: number;
          sizeVariations?: SizeVariation[];
        };
        error?: string;
      }>(res);
      if (!res.ok || !data.product) {
        throw new Error(data.error || "Could not save variations");
      }
      setStockVersion(data.product.stockVersion);
      setDrafts(draftsFromVariations(data.product.sizeVariations || []));
      setEditorOk(
        normalized.length
          ? `Saved ${normalized.length} size/price variation(s).`
          : "Saved — this product has no size variations (simple product).",
      );
      void loadList();
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Size & Price Variations"
        description="Manage sellable size/capacity rows and their regular prices on existing products. Discount rules stay under Discount Rules."
      />
      <Card>
        <p className="text-sm text-slate-600">
          Each row is a sellable SKU on the same product (own regular price,
          stock, and enabled flag). Empty variation list = simple product.
          Linked capacity/flow/colour siblings, specifications, and discount
          assignments are not edited here — use the product editor or{" "}
          <Link
            href="/admin/products/discount-rules"
            className="font-semibold text-pb-pink hover:underline"
          >
            Discount Rules
          </Link>{" "}
          for those.
        </p>
      </Card>

      {editingId ? (
        <Card
          title={`Variations: ${editingName || editingId}`}
          actions={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`${btnSecondary} ${btnSmall}`}
                disabled={saveBusy}
                onClick={closeEditor}
              >
                Back to list
              </button>
              <button
                type="button"
                className={`${btnPrimary} ${btnSmall}`}
                disabled={saveBusy || loadBusy}
                onClick={() => void saveVariations()}
              >
                Save variations
              </button>
            </div>
          }
        >
          <Notice error={editorError} ok={editorOk} />
          {loadBusy ? (
            <Loading label="Loading variations…" />
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Examples of labels (do not invent catalog data): 60 ml, 150 ml,
                240 ml — each with its own regular PKR price, SKU, and stock.
                Stable variation IDs are preserved on save.
              </p>
              {drafts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-500">
                  No size variations yet. This product sells as a simple SKU
                  until you add rows.
                </p>
              ) : (
                <div className="space-y-3">
                  {drafts.map((row, index) => (
                    <div
                      key={row.id}
                      className="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-6"
                    >
                      <Field label="Size / capacity label">
                        <input
                          className={inputClass}
                          value={row.sizeLabel}
                          placeholder="e.g. 150 ml"
                          onChange={(e) => {
                            const sizeLabel = e.target.value;
                            setDrafts((prev) => {
                              const next = [...prev];
                              next[index] = { ...row, sizeLabel };
                              return next;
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
                            setDrafts((prev) => {
                              const next = [...prev];
                              next[index] = { ...row, sku };
                              return next;
                            });
                          }}
                        />
                      </Field>
                      <Field label="Regular price (PKR)">
                        <input
                          className={inputClass}
                          inputMode="decimal"
                          value={row.price}
                          placeholder="1100"
                          onChange={(e) => {
                            const price = e.target.value;
                            setDrafts((prev) => {
                              const next = [...prev];
                              next[index] = { ...row, price };
                              return next;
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
                            setDrafts((prev) => {
                              const next = [...prev];
                              next[index] = { ...row, stockQuantity };
                              return next;
                            });
                          }}
                        />
                      </Field>
                      <div className="flex items-end pb-1">
                        <Toggle
                          label="Enabled"
                          checked={row.enabled}
                          onChange={(enabled) => {
                            setDrafts((prev) => {
                              const next = [...prev];
                              next[index] = { ...row, enabled };
                              return next;
                            });
                          }}
                        />
                      </div>
                      <div className="flex items-end pb-1">
                        <button
                          type="button"
                          className={btnSecondary}
                          onClick={() =>
                            setDrafts((prev) =>
                              prev.filter((_, i) => i !== index),
                            )
                          }
                        >
                          Remove
                        </button>
                      </div>
                      <p className="md:col-span-6 text-[11px] text-slate-400">
                        id {row.id}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                className={btnSecondary}
                onClick={() => setDrafts((prev) => [...prev, newDraftRow()])}
              >
                Add size / price row
              </button>
              <p className="text-xs text-slate-500">
                Full product details (images, colour links, specs) remain on{" "}
                <Link
                  href={`/admin/products/${encodeURIComponent(editingId)}`}
                  className="font-semibold text-pb-pink hover:underline"
                >
                  Edit product
                </Link>
                .
              </p>
            </div>
          )}
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[14rem] flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Search products
              </label>
              <input
                className={inputClass}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, SKU, or slug…"
              />
            </div>
          </div>

          <Notice error={listError} />
          {!products && !listError ? (
            <Loading label="Loading products…" />
          ) : (
            <div className={tableWrap}>
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr>
                    <th className={thClass}>Product</th>
                    <th className={thClass}>SKU</th>
                    <th className={thClass}>Variations</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass} />
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td className={tdClass} colSpan={5}>
                        No products match this search.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((p) => {
                      const count = p.sizeVariations?.length || 0;
                      return (
                        <tr key={p.id}>
                          <td className={tdClass}>
                            <div className="flex items-center gap-3">
                              <ProductThumb src={p.image} alt={p.name} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-800">
                                  {p.name}
                                </p>
                                <p className="truncate text-xs text-slate-400">
                                  {p.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className={tdClass}>{p.sku || "—"}</td>
                          <td className={tdClass}>
                            {count === 0 ? (
                              <span className="text-xs text-slate-500">
                                Simple product
                              </span>
                            ) : (
                              <span className="text-xs text-slate-700">
                                {count} size
                                {count === 1 ? "" : "s"}
                                {p.sizeVariations?.length ? (
                                  <span className="mt-0.5 block text-[11px] text-slate-400">
                                    {p.sizeVariations
                                      .slice(0, 3)
                                      .map(
                                        (v) =>
                                          `${v.sizeLabel}${
                                            v.price != null
                                              ? ` · Rs ${v.price.toLocaleString()}`
                                              : ""
                                          }`,
                                      )
                                      .join(", ")}
                                    {p.sizeVariations.length > 3 ? "…" : ""}
                                  </span>
                                ) : null}
                              </span>
                            )}
                          </td>
                          <td className={tdClass}>
                            <span
                              className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${
                                p.status === "published"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : p.status === "draft"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className={`${tdClass} text-right`}>
                            <button
                              type="button"
                              className={`${btnSecondary} ${btnSmall}`}
                              onClick={() => void openEditor(p.id)}
                            >
                              Manage variations
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
