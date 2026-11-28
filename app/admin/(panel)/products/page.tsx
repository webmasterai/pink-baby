"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { inputClass } from "@/components/admin/StructuredDocForm";
import {
  btnPrimary,
  btnSecondary,
  btnSmall,
  formatDate,
  Loading,
  Notice,
  PageHead,
  tableWrap,
  tdClass,
  thClass,
  useAdminResource,
  readJson,
} from "@/components/admin/AdminUi";
import { apiFetch } from "@/lib/client-fetch";

type DiscountStatusSummary = {
  kind: "none" | "rule" | "manual_sale" | "rule_skipped_manual_sale";
  effectivePrice: number | null;
  regularPrice: number | null;
  ruleId: string | null;
  ruleName: string | null;
  badgeLabel: string | null;
  dealLabel: string | null;
  summary: string;
  assignedRuleId: string | null;
  assignedRuleName: string | null;
};

type SizeSummary = {
  id: string;
  sizeLabel: string;
  sku: string;
  stockQuantity: number;
  enabled: boolean;
  price?: number | null;
  compareAtPrice?: number | null;
  discount?: DiscountStatusSummary | null;
};

type ProductSummary = {
  id: string;
  slug: string;
  sku: string | null;
  name: string;
  status: string;
  available: boolean;
  featured: boolean;
  primaryCategorySlug: string | null;
  price: number | null;
  regularPrice?: number | null;
  salePrice?: number | null;
  onSale?: boolean;
  image?: string;
  imageAlt?: string;
  updatedAt: string;
  stockQuantity?: number | null;
  discount?: DiscountStatusSummary;
  sizeVariations?: SizeSummary[];
};

type RuleOption = {
  id: string;
  internalName: string;
  enabled: boolean;
  type: "percent" | "fixed";
  value: number;
  badgeLabel: string;
  dealLabel: string;
  targetCount: number;
};

type BulkTargetKey = string; // productId or productId::variationId

type PreviewLine = {
  productId: string;
  productName: string;
  variationId: string | null;
  sizeLabel: string | null;
  sku: string | null;
  before: number | null;
  after: number | null;
  mode: "set" | "adjust";
  value: number;
  error?: string;
};

const PAGE_SIZE = 25;

function targetKey(productId: string, variationId?: string | null) {
  return variationId ? `${productId}::${variationId}` : productId;
}

export default function AdminProductsPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Record<BulkTargetKey, true>>({});
  const [bulkMode, setBulkMode] = useState<"set" | "adjust">("set");
  const [bulkValue, setBulkValue] = useState("0");
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [previewLines, setPreviewLines] = useState<PreviewLine[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkOk, setBulkOk] = useState<string | null>(null);
  const [assignRuleId, setAssignRuleId] = useState("");
  const [ruleOptions, setRuleOptions] = useState<RuleOption[]>([]);
  const [discountBusy, setDiscountBusy] = useState(false);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountOk, setDiscountOk] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const filterKey = `${debounced}|${status}|${archived}`;
  const pageSafe = page;

  const params = new URLSearchParams();
  if (debounced) params.set("q", debounced);
  if (status) params.set("status", status);
  if (archived) params.set("archived", "1");
  const { data, error, loading } = useAdminResource<{ products: ProductSummary[] }>(
    `/api/admin/cms/products?${params.toString()}&_=${reloadToken}`,
  );
  const products = useMemo(() => data?.products || [], [data]);
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const currentPage = Math.min(pageSafe, totalPages);
  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return products.slice(start, start + PAGE_SIZE);
  }, [products, currentPage]);

  // Reset page when filters change without setState-in-effect.
  const [prevFilter, setPrevFilter] = useState(filterKey);
  if (prevFilter !== filterKey) {
    setPrevFilter(filterKey);
    if (page !== 1) setPage(1);
  }

  const selectedCount = Object.keys(selected).length;

  function toggleTarget(key: BulkTargetKey, on: boolean) {
    setSelected((prev) => {
      const next = { ...prev };
      if (on) next[key] = true;
      else delete next[key];
      return next;
    });
    setPreviewToken(null);
    setPreviewLines([]);
    setBulkOk(null);
    setDiscountOk(null);
  }

  function buildTargets() {
    const value = Number(bulkValue);
    const targets: {
      productId: string;
      variationId?: string | null;
      mode: "set" | "adjust";
      value: number;
    }[] = [];
    for (const key of Object.keys(selected)) {
      const [productId, variationId] = key.split("::");
      targets.push({
        productId: productId!,
        variationId: variationId || null,
        mode: bulkMode,
        value,
      });
    }
    return targets;
  }

  async function runPreview() {
    setBulkError(null);
    setBulkOk(null);
    setBulkBusy(true);
    try {
      const targets = buildTargets();
      if (!targets.length) throw new Error("Select at least one product or size row.");
      if (!Number.isFinite(Number(bulkValue))) throw new Error("Enter a valid stock value.");
      const res = await apiFetch("/api/admin/cms/products/bulk-stock", {
        method: "POST",
        json: { action: "preview", targets },
      });
      const data = await readJson<{ preview?: { previewToken: string; lines: PreviewLine[] }; error?: string }>(res);
      if (!res.ok || !data.preview) throw new Error(data.error || "Preview failed.");
      setPreviewToken(data.preview.previewToken);
      setPreviewLines(data.preview.lines);
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : "Preview failed.");
      setPreviewToken(null);
      setPreviewLines([]);
    } finally {
      setBulkBusy(false);
    }
  }

  async function runApply() {
    if (!previewToken) {
      setBulkError("Preview changes before applying.");
      return;
    }
    if (!confirm("Apply stock changes only to the previewed rows?")) return;
    setBulkError(null);
    setBulkOk(null);
    setBulkBusy(true);
    try {
      const targets = buildTargets();
      const res = await apiFetch("/api/admin/cms/products/bulk-stock", {
        method: "POST",
        json: { action: "apply", targets, previewToken },
      });
      const data = await readJson<{
        preview?: { lines: PreviewLine[] };
        applied?: boolean;
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || "Apply failed.");
      setBulkOk(`Applied ${data.preview?.lines.filter((l) => !l.error).length || 0} stock update(s).`);
      setPreviewToken(null);
      setPreviewLines([]);
      setSelected({});
      setReloadToken((n) => n + 1);
    } catch (e) {
      setBulkError(e instanceof Error ? e.message : "Apply failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  function buildDiscountTargets() {
    const targets: { productId: string; variationId: string | null }[] = [];
    for (const key of Object.keys(selected)) {
      const [productId, variationId] = key.split("::");
      targets.push({
        productId: productId!,
        variationId: variationId || null,
      });
    }
    return targets;
  }

  async function loadRuleOptions() {
    try {
      const res = await apiFetch("/api/admin/cms/products/discount-rule-assignments");
      const data = await readJson<{
        rules?: RuleOption[];
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || "Could not load discount rules.");
      setRuleOptions(data.rules || []);
      setAssignRuleId((prev) => {
        if (prev && (data.rules || []).some((r) => r.id === prev)) return prev;
        const firstEnabled = (data.rules || []).find((r) => r.enabled);
        return firstEnabled?.id || (data.rules || [])[0]?.id || "";
      });
    } catch (e) {
      setDiscountError(
        e instanceof Error ? e.message : "Could not load discount rules.",
      );
    }
  }

  useEffect(() => {
    void loadRuleOptions();
  }, [reloadToken]);

  async function runAssignRule() {
    setDiscountError(null);
    setDiscountOk(null);
    const targets = buildDiscountTargets();
    if (!targets.length) {
      setDiscountError(
        "No products selected. Zero selection means no discount assignment changes.",
      );
      return;
    }
    if (!assignRuleId) {
      setDiscountError("Select a discount rule to assign.");
      return;
    }
    const rule = ruleOptions.find((r) => r.id === assignRuleId);
    if (
      !confirm(
        `Assign “${rule?.internalName || assignRuleId}” to ${targets.length} selected target(s), enable that rule if it has targets, and publish to the storefront?\n\nThis updates Discount Rules targeting only — it does not rewrite product base prices.`,
      )
    ) {
      return;
    }
    setDiscountBusy(true);
    try {
      const res = await apiFetch(
        "/api/admin/cms/products/discount-rule-assignments",
        {
          method: "POST",
          json: {
            action: "assign",
            ruleId: assignRuleId,
            targets,
            publish: true,
          },
        },
      );
      const data = await readJson<{
        message?: string;
        changed?: number;
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || "Assign failed.");
      setDiscountOk(data.message || `Assigned ${data.changed || 0} target(s).`);
      setSelected({});
      setReloadToken((n) => n + 1);
    } catch (e) {
      setDiscountError(e instanceof Error ? e.message : "Assign failed.");
    } finally {
      setDiscountBusy(false);
    }
  }

  async function runRemoveRuleAssignments() {
    setDiscountError(null);
    setDiscountOk(null);
    const targets = buildDiscountTargets();
    if (!targets.length) {
      setDiscountError(
        "No products selected. Zero selection means no discount assignment changes.",
      );
      return;
    }
    if (
      !confirm(
        `Remove discount rule assignments from ${targets.length} selected target(s) and publish?\n\nManual sale prices stored on the product (if any) are left unchanged — edit the product to clear those.`,
      )
    ) {
      return;
    }
    setDiscountBusy(true);
    try {
      const res = await apiFetch(
        "/api/admin/cms/products/discount-rule-assignments",
        {
          method: "POST",
          json: {
            action: "remove",
            ruleId: null,
            targets,
            publish: true,
          },
        },
      );
      const data = await readJson<{
        message?: string;
        changed?: number;
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || "Remove failed.");
      setDiscountOk(data.message || `Removed ${data.changed || 0} assignment(s).`);
      setSelected({});
      setReloadToken((n) => n + 1);
    } catch (e) {
      setDiscountError(e instanceof Error ? e.message : "Remove failed.");
    } finally {
      setDiscountBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHead
        title="Products"
        description="Thumbnails, SKU, category, price, availability and publication status."
        actions={
          <Link href="/admin/products/new" className={btnPrimary}>
            + New product
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Search name, slug or SKU…"
          aria-label="Search products"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className={`${inputClass} !w-40`}
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="accent-pink-500"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Include archived
        </label>
        <span className="ml-auto text-xs text-slate-500">
          {products.length} products · page {currentPage}/{totalPages}
        </span>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="font-display text-base font-bold">Bulk stock update</h3>
        <p className="text-xs text-slate-500">
          Select explicit product or size rows below, preview the resulting stock, then apply.
          Unselected catalog rows are never changed.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Mode
            <select
              className={`${inputClass} mt-1 !w-36`}
              value={bulkMode}
              onChange={(e) => {
                setBulkMode(e.target.value as "set" | "adjust");
                setPreviewToken(null);
                setPreviewLines([]);
              }}
            >
              <option value="set">Set absolute</option>
              <option value="adjust">Adjust (+/−)</option>
            </select>
          </label>
          <label className="text-sm">
            Value
            <input
              className={`${inputClass} mt-1 !w-28`}
              inputMode="numeric"
              value={bulkValue}
              onChange={(e) => {
                setBulkValue(e.target.value);
                setPreviewToken(null);
                setPreviewLines([]);
              }}
            />
          </label>
          <button
            type="button"
            className={btnSecondary}
            disabled={bulkBusy || selectedCount === 0}
            onClick={() => void runPreview()}
          >
            Preview ({selectedCount})
          </button>
          <button
            type="button"
            className={btnPrimary}
            disabled={bulkBusy || !previewToken}
            onClick={() => void runApply()}
          >
            Apply previewed
          </button>
        </div>
        <Notice error={bulkError} ok={bulkOk} />
        {previewLines.length > 0 ? (
          <div className={tableWrap}>
            <table className="w-full min-w-[640px]">
              <thead>
                <tr>
                  <th className={thClass}>Product</th>
                  <th className={thClass}>Size / SKU</th>
                  <th className={thClass}>Before</th>
                  <th className={thClass}>After</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {previewLines.map((line, i) => (
                  <tr key={`${line.productId}-${line.variationId || "simple"}-${i}`}>
                    <td className={tdClass}>{line.productName}</td>
                    <td className={tdClass}>
                      {line.sizeLabel || "Simple"}
                      {line.sku ? ` · ${line.sku}` : ""}
                    </td>
                    <td className={tdClass}>{line.before ?? "—"}</td>
                    <td className={tdClass}>{line.after ?? "—"}</td>
                    <td className={tdClass}>
                      {line.error ? (
                        <span className="text-red-600">{line.error}</span>
                      ) : (
                        <span className="text-emerald-700">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold">
              Assign discount rule
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Uses the same Discount Rules targeting as{" "}
              <Link
                href="/admin/products/discount-rules"
                className="font-semibold text-pb-pink hover:underline"
              >
                Products → Discount Rules
              </Link>
              . Assignments overlay prices at read time — they do not rewrite
              base catalog prices. Zero selection means no changes. Create or
              edit rule values under Discount Rules; promo popups only advertise
              linked rules that still have effective targets.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Rule
            <select
              className={`${inputClass} mt-1 !min-w-[14rem]`}
              value={assignRuleId}
              onChange={(e) => setAssignRuleId(e.target.value)}
              disabled={discountBusy || ruleOptions.length === 0}
            >
              {ruleOptions.length === 0 ? (
                <option value="">No rules yet — create one first</option>
              ) : (
                ruleOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.internalName}
                    {r.enabled ? "" : " (disabled)"} · {r.badgeLabel || r.value}
                    {r.targetCount ? ` · ${r.targetCount} targets` : ""}
                  </option>
                ))
              )}
            </select>
          </label>
          <button
            type="button"
            className={btnPrimary}
            disabled={
              discountBusy || selectedCount === 0 || !assignRuleId || ruleOptions.length === 0
            }
            onClick={() => void runAssignRule()}
          >
            Assign rule ({selectedCount})
          </button>
          <button
            type="button"
            className={btnSecondary}
            disabled={discountBusy || selectedCount === 0}
            onClick={() => void runRemoveRuleAssignments()}
          >
            Remove rule assignment ({selectedCount})
          </button>
          <Link
            href="/admin/products/discount-rules"
            className={`${btnSecondary} inline-flex items-center`}
          >
            Manage rules
          </Link>
        </div>
        {selectedCount === 0 ? (
          <p className="text-xs text-amber-800">
            Select products or size rows in the table below. With nothing
            selected, Assign / Remove do nothing.
          </p>
        ) : null}
        <Notice error={discountError} ok={discountOk} />
      </div>

      <Notice error={error} />
      {loading && !data ? (
        <Loading />
      ) : (
        <div className={tableWrap}>
          <table className="w-full min-w-[960px]">
            <thead>
              <tr>
                <th className={thClass}>Select</th>
                <th className={thClass}>Product</th>
                <th className={thClass}>SKU</th>
                <th className={thClass}>Category</th>
                <th className={thClass}>Price</th>
                <th className={thClass}>Discount</th>
                <th className={thClass}>Availability</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Updated</th>
                <th className={thClass} />
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td className={tdClass} colSpan={10}>
                    No products found.
                  </td>
                </tr>
              ) : (
                pageItems.map((p) => {
                  const variations = p.sizeVariations || [];
                  const hasSizes = variations.length > 0;
                  const discount = p.discount;
                  return (
                    <tr key={p.id}>
                      <td className={tdClass}>
                        {hasSizes ? (
                          <div className="space-y-1">
                            {variations.map((v) => {
                              const key = targetKey(p.id, v.id);
                              return (
                                <label key={v.id} className="flex items-center gap-2 text-xs">
                                  <input
                                    type="checkbox"
                                    className="accent-pink-500"
                                    checked={Boolean(selected[key])}
                                    onChange={(e) => toggleTarget(key, e.target.checked)}
                                  />
                                  <span>
                                    {v.sizeLabel} ({v.stockQuantity})
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          <input
                            type="checkbox"
                            className="accent-pink-500"
                            aria-label={`Select ${p.name}`}
                            checked={Boolean(selected[targetKey(p.id)])}
                            onChange={(e) => toggleTarget(targetKey(p.id), e.target.checked)}
                          />
                        )}
                      </td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                            {p.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.image}
                                alt={p.imageAlt || p.name}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div>
                            <Link
                              href={`/admin/products/${p.id}`}
                              className="font-semibold hover:text-pb-pink"
                            >
                              {p.name}
                            </Link>
                            {p.featured ? (
                              <span className="ml-2 rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-semibold text-pb-pink">
                                Featured
                              </span>
                            ) : null}
                            <div className="text-xs text-slate-400">{p.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className={tdClass}>{p.sku || "—"}</td>
                      <td className={tdClass}>{p.primaryCategorySlug || "—"}</td>
                      <td className={tdClass}>
                        {p.price != null ? `Rs ${p.price.toLocaleString()}` : "—"}
                        {discount?.kind === "rule" &&
                        discount.regularPrice != null &&
                        discount.effectivePrice != null &&
                        discount.regularPrice > discount.effectivePrice ? (
                          <div className="text-[11px] text-slate-400 line-through">
                            Rs {discount.regularPrice.toLocaleString()}
                          </div>
                        ) : null}
                      </td>
                      <td className={tdClass}>
                        {discount?.kind === "rule" ? (
                          <div>
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              Rule
                            </span>
                            <div className="mt-0.5 text-xs text-slate-600">
                              {discount.ruleName || "—"}
                              {discount.badgeLabel
                                ? ` · ${discount.badgeLabel}`
                                : ""}
                            </div>
                          </div>
                        ) : discount?.kind === "manual_sale" ? (
                          <div>
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                              Manual sale
                            </span>
                            <div className="mt-0.5 text-xs text-slate-500">
                              Stored on product
                            </div>
                          </div>
                        ) : discount?.kind === "rule_skipped_manual_sale" ? (
                          <div>
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                              Manual sale
                            </span>
                            <div className="mt-0.5 text-xs text-slate-500">
                              Rule skipped: {discount.ruleName}
                            </div>
                          </div>
                        ) : discount?.assignedRuleId ? (
                          <div className="text-xs text-slate-500">
                            {discount.summary}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        {p.available ? (
                          <span className="font-semibold text-emerald-700">In stock</span>
                        ) : (
                          <span className="font-semibold text-slate-500">Unavailable</span>
                        )}
                        {hasSizes ? (
                          <div className="text-[11px] text-slate-400">
                            {variations.length} size(s)
                          </div>
                        ) : p.stockQuantity != null ? (
                          <div className="text-[11px] text-slate-400">
                            Qty {p.stockQuantity}
                          </div>
                        ) : null}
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
                      <td className={tdClass}>{formatDate(p.updatedAt)}</td>
                      <td className={`${tdClass} text-right`}>
                        <Link
                          href={`/admin/products/${p.id}`}
                          className={`${btnSecondary} ${btnSmall}`}
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            className={btnSecondary}
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className={btnSecondary}
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
