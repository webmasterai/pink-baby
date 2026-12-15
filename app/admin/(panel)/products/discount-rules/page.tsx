"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DocToolbar,
  Field,
  inputClass,
  useCmsDocument,
} from "@/components/admin/StructuredDocForm";
import {
  Card,
  Loading,
  Toggle,
  btnDanger,
  btnPrimary,
  btnSecondary,
  btnSmall,
  readJson,
  tableWrap,
  tdClass,
  thClass,
} from "@/components/admin/AdminUi";
import { apiFetch } from "@/lib/client-fetch";
import {
  computeRuleSalePrice,
  countDiscountRuleTargets,
  findDiscountAssignmentConflicts,
  formatDiscountRuleBadgeLabel,
  isDiscountRuleActive,
  isDiscountTargetUnavailable,
  normalizeDiscountRulesPayload,
  validateDiscountRuleFields,
} from "@/lib/cms/discount-rules-shared";
import type {
  DiscountRule,
  DiscountRuleAssignment,
  DiscountRulesPayload,
} from "@/lib/cms/types";
import { storeTodayDateString } from "@/lib/store-time";

type ProductOption = {
  id: string;
  name: string;
  sku: string | null;
  image?: string | null;
  imageAlt?: string | null;
  price: number | null;
  regularPrice?: number | null;
  salePrice?: number | null;
  onSale?: boolean;
  available?: boolean;
  stockStatus?: string | null;
  stockQuantity?: number | null;
  sizeVariations?: {
    id: string;
    sizeLabel: string;
    sku: string;
    price: number;
    compareAtPrice?: number | null;
    stockQuantity?: number | null;
    enabled: boolean;
    image?: string | null;
  }[];
};

type CatalogTarget = {
  key: string;
  productId: string;
  variationId: string | null;
  kind: "product" | "variation";
  name: string;
  sku: string;
  variationLabel: string | null;
  image: string | null;
  imageAlt: string;
  searchText: string;
  basePrice: number | null;
  available?: boolean;
  stockStatus?: string | null;
  stockQuantity?: number | null;
  enabled?: boolean;
  alreadyDiscounted: boolean;
};

type TargetStatus = {
  status: "eligible" | "skipped";
  reason: string;
  resulting: number | null;
};

type CatalogFilter = "all" | "selected";

function newRuleId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `dr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `dr_${Date.now().toString(36)}`;
}

function emptyRule(): DiscountRule {
  return {
    id: newRuleId(),
    internalName: "New discount rule",
    badgeLabel: formatDiscountRuleBadgeLabel({ type: "percent", value: 10 }),
    dealLabel: "",
    type: "percent",
    value: 10,
    enabled: false,
    startsOn: null,
    endsOn: null,
    assignments: [],
  };
}

function assignmentKey(a: DiscountRuleAssignment): string {
  return `${a.productId}::${a.variationId || ""}`;
}

function formatMoney(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `Rs ${Math.round(value).toLocaleString("en-PK")}`;
}

function buildCatalogTargets(products: ProductOption[]): CatalogTarget[] {
  const out: CatalogTarget[] = [];
  for (const prod of products) {
    const parentImage = (prod.image || "").trim() || null;
    const parentAlt = prod.imageAlt || prod.name;
    const base = prod.regularPrice ?? prod.price ?? null;
    const vars = prod.sizeVariations || [];
    const alreadyProduct = Boolean(
      prod.onSale &&
        prod.salePrice != null &&
        (prod.regularPrice ?? prod.price) != null &&
        prod.salePrice < (prod.regularPrice ?? prod.price)!,
    );
    out.push({
      key: `${prod.id}::`,
      productId: prod.id,
      variationId: null,
      kind: "product",
      name: prod.name,
      sku: (prod.sku || "").trim() || "—",
      variationLabel: null,
      image: parentImage,
      imageAlt: parentAlt,
      searchText: [prod.name, prod.sku, prod.id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
      basePrice: base,
      available: prod.available,
      stockStatus: prod.stockStatus,
      stockQuantity: prod.stockQuantity,
      alreadyDiscounted: alreadyProduct,
    });
    for (const v of vars) {
      const varImage = (v.image || "").trim() || parentImage;
      out.push({
        key: `${prod.id}::${v.id}`,
        productId: prod.id,
        variationId: v.id,
        kind: "variation",
        name: prod.name,
        sku: (v.sku || "").trim() || "—",
        variationLabel: v.sizeLabel || null,
        image: varImage,
        imageAlt: parentAlt,
        searchText: [prod.name, prod.sku, v.sizeLabel, v.sku, v.id, prod.id]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        basePrice: v.price,
        stockQuantity: v.stockQuantity,
        enabled: v.enabled,
        alreadyDiscounted:
          v.compareAtPrice != null && v.compareAtPrice > v.price,
      });
    }
  }
  return out;
}

function evaluateTargetStatus(
  target: Pick<
    CatalogTarget,
    | "productId"
    | "variationId"
    | "basePrice"
    | "available"
    | "stockStatus"
    | "stockQuantity"
    | "enabled"
    | "alreadyDiscounted"
  >,
  rule: DiscountRule,
  conflictKeys: Set<string>,
  today: string,
): TargetStatus {
  const conflict =
    conflictKeys.has(`${target.productId}::${target.variationId || ""}`) ||
    (!target.variationId && conflictKeys.has(`${target.productId}::`));
  const unavailable = isDiscountTargetUnavailable({
    available: target.available,
    stockStatus: target.stockStatus || undefined,
    stockQuantity: target.stockQuantity,
    enabled: target.enabled,
  });

  if (!isDiscountRuleActive(rule, today)) {
    return {
      status: "skipped",
      reason: rule.enabled ? "Outside schedule" : "Rule disabled",
      resulting: null,
    };
  }
  if (unavailable) {
    return {
      status: "skipped",
      reason: "Out of stock / unavailable",
      resulting: null,
    };
  }
  if (target.alreadyDiscounted) {
    return {
      status: "skipped",
      reason: "Already has an active sale price",
      resulting: null,
    };
  }
  if (conflict) {
    return {
      status: "skipped",
      reason: "Conflicting rules for this SKU",
      resulting: null,
    };
  }
  if (target.basePrice == null) {
    return { status: "skipped", reason: "No base price", resulting: null };
  }
  const computed = computeRuleSalePrice(target.basePrice, rule);
  if (computed.price == null) {
    return {
      status: "skipped",
      reason: computed.error || "Invalid",
      resulting: null,
    };
  }
  return { status: "eligible", reason: "", resulting: computed.price };
}

function TargetThumb({
  src,
  alt,
  compact,
}: {
  src: string | null;
  alt: string;
  compact?: boolean;
}) {
  const size = compact ? "h-12 w-12" : "h-14 w-14 sm:h-16 sm:w-16";
  return (
    <span
      className={`relative ${size} shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-contain p-0.5"
          loading="lazy"
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center text-[10px] font-medium uppercase tracking-wide text-slate-400"
          aria-hidden
        >
          No img
        </span>
      )}
    </span>
  );
}

function StatusPill({ status, reason }: TargetStatus) {
  if (status === "eligible") {
    return (
      <span className="inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
        Eligible
      </span>
    );
  }
  return (
    <span className="inline-flex max-w-full flex-col gap-0.5">
      <span className="inline-flex w-fit rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
        Skipped
      </span>
      {reason ? (
        <span className="text-[11px] leading-snug text-amber-900/80">
          {reason}
        </span>
      ) : null}
    </span>
  );
}

export default function AdminDiscountRulesPage() {
  const doc = useCmsDocument<DiscountRulesPayload>("discount_rules");
  const raw = doc.payload;
  const p = useMemo(
    () =>
      raw ? normalizeDiscountRulesPayload(raw, { preserveInput: true }) : null,
    [raw],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [targetQuery, setTargetQuery] = useState("");
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>("all");
  const [selectedListFilter, setSelectedListFilter] = useState("");
  const today = storeTodayDateString();

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch("/api/admin/cms/products?limit=500");
        const data = await readJson<{ products?: ProductOption[] }>(res);
        if (res.ok && data.products) setProducts(data.products);
      } catch {
        // ignore
      }
    })();
  }, []);

  const selected =
    p?.rules.find((r) => r.id === selectedId) || p?.rules[0] || null;

  const conflicts = useMemo(
    () => (p ? findDiscountAssignmentConflicts(p.rules, today) : []),
    [p, today],
  );

  const catalogTargets = useMemo(
    () => buildCatalogTargets(products),
    [products],
  );

  const catalogByKey = useMemo(() => {
    const map = new Map<string, CatalogTarget>();
    for (const t of catalogTargets) map.set(t.key, t);
    return map;
  }, [catalogTargets]);

  const selectedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const a of selected?.assignments || []) set.add(assignmentKey(a));
    return set;
  }, [selected]);

  const conflictKeys = useMemo(() => {
    if (!selected || !p) return new Set<string>();
    return new Set(
      findDiscountAssignmentConflicts(
        p.rules.filter((r) => r.id === selected.id || r.enabled),
        today,
      ).map((c) => c.key),
    );
  }, [selected, p, today]);

  function updateRules(rules: DiscountRule[]) {
    if (!p) return;
    doc.update({ rules });
  }

  function patchSelected(patch: Partial<DiscountRule>) {
    if (!p || !selected) return;
    const next = { ...selected, ...patch };
    if (patch.type !== undefined || patch.value !== undefined) {
      next.badgeLabel = formatDiscountRuleBadgeLabel(next);
    }
    updateRules(p.rules.map((r) => (r.id === selected.id ? next : r)));
  }

  function setAssignmentSelected(
    productId: string,
    variationId: string | null,
    checked: boolean,
  ) {
    if (!selected) return;
    const key = `${productId}::${variationId || ""}`;
    const exists = selected.assignments.some(
      (a) => assignmentKey(a) === key,
    );
    if (checked && !exists) {
      patchSelected({
        assignments: [
          ...selected.assignments,
          { productId, variationId },
        ],
      });
      return;
    }
    if (!checked && exists) {
      patchSelected({
        assignments: selected.assignments.filter(
          (a) => assignmentKey(a) !== key,
        ),
      });
    }
  }

  function clearAllTargets() {
    if (!selected) return;
    if (
      selected.assignments.length > 0 &&
      !confirm(
        `Clear all ${selected.assignments.length} selected target(s) from this rule? The rule will stay disabled until you select new targets and enable it.`,
      )
    ) {
      return;
    }
    patchSelected({ assignments: [], enabled: false });
  }

  const filteredCatalog = useMemo(() => {
    if (!selected) return [];
    const q = targetQuery.trim().toLowerCase();
    let rows = catalogTargets;
    if (catalogFilter === "selected") {
      rows = rows.filter((t) => selectedKeys.has(t.key));
    }
    if (q) {
      rows = rows.filter((t) => t.searchText.includes(q));
    } else if (catalogFilter === "all") {
      rows = rows.slice(0, 80);
    }
    return rows;
  }, [
    catalogTargets,
    targetQuery,
    catalogFilter,
    selectedKeys,
    selected,
  ]);

  const targetCounts = selected
    ? countDiscountRuleTargets(selected)
    : { productCount: 0, variationCount: 0, wholeProductCount: 0 };

  const previewLines = useMemo(() => {
    if (!selected) return [];
    return selected.assignments.map((a) => {
      const key = assignmentKey(a);
      const target = catalogByKey.get(key);
      const fallback: CatalogTarget = {
        key,
        productId: a.productId,
        variationId: a.variationId,
        kind: a.variationId ? "variation" : "product",
        name: a.productId,
        sku: "—",
        variationLabel: null,
        image: null,
        imageAlt: "",
        searchText: "",
        basePrice: null,
        alreadyDiscounted: false,
      };
      const row = target || fallback;
      const evaled = evaluateTargetStatus(row, selected, conflictKeys, today);
      return {
        key,
        name: row.name,
        sku: row.sku,
        variationLabel: row.variationLabel,
        kind: row.kind,
        image: row.image,
        imageAlt: row.imageAlt || row.name,
        current: row.basePrice,
        ...evaled,
      };
    });
  }, [selected, catalogByKey, conflictKeys, today]);

  const eligiblePreviewCount = previewLines.filter(
    (l) => l.status === "eligible",
  ).length;
  const skippedPreviewCount = previewLines.length - eligiblePreviewCount;

  const selectedListRows = useMemo(() => {
    if (!selected) return [];
    const q = selectedListFilter.trim().toLowerCase();
    return selected.assignments
      .map((a) => {
        const key = assignmentKey(a);
        const target = catalogByKey.get(key);
        const name = target?.name || a.productId;
        const sku = target?.sku || "—";
        const variationLabel = target?.variationLabel || null;
        const searchText = [name, sku, variationLabel, a.productId]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return {
          key,
          productId: a.productId,
          variationId: a.variationId,
          name,
          sku,
          variationLabel,
          kind: (target?.kind ||
            (a.variationId ? "variation" : "product")) as
            | "product"
            | "variation",
          image: target?.image || null,
          imageAlt: target?.imageAlt || name,
          searchText,
        };
      })
      .filter((row) => !q || row.searchText.includes(q));
  }, [selected, catalogByKey, selectedListFilter]);

  const fieldError = selected
    ? validateDiscountRuleFields(selected)
    : null;

  const broadTargetWarning =
    selected &&
    !selected.enabled &&
    selected.assignments.length >= 20
      ? `This rule currently has ${selected.assignments.length} saved targets. Keep it disabled until you narrow the selection to the intended products, then enable and Publish.`
      : null;

  const derivedBadge = selected
    ? formatDiscountRuleBadgeLabel(selected)
    : "";

  return (
    <div className="space-y-5">
      <DocToolbar
        title="Discount Rules"
        description="Select explicit products/variations, preview prices, enable, then Publish. Empty selection means no products. Promo popups never assign discounts — they only display offers from linked published rules."
        meta={doc.meta}
        dirty={doc.dirty}
        busy={doc.busy}
        error={doc.error}
        ok={doc.ok}
        onSave={doc.saveDraft}
        onPublish={doc.publish}
      />
      {!p ? (
        doc.error ? null : (
          <Loading />
        )
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,16rem)_1fr]">
          <Card
            title="Rules"
            actions={
              <button
                type="button"
                className={`${btnSecondary} ${btnSmall}`}
                onClick={() => {
                  const rule = emptyRule();
                  updateRules([...p.rules, rule]);
                  setSelectedId(rule.id);
                }}
              >
                + Rule
              </button>
            }
          >
            <ul className="space-y-1">
              {p.rules.length === 0 ? (
                <li className="text-sm text-slate-500">No rules yet.</li>
              ) : null}
              {p.rules.map((rule) => {
                const active = isDiscountRuleActive(rule, today);
                const counts = countDiscountRuleTargets(rule);
                return (
                  <li key={rule.id}>
                    <button
                      type="button"
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                        selected?.id === rule.id
                          ? "bg-pb-blush/60 font-semibold"
                          : "hover:bg-slate-50"
                      }`}
                      onClick={() => setSelectedId(rule.id)}
                    >
                      <span className="block truncate">{rule.internalName}</span>
                      <span className="text-xs text-slate-500">
                        {rule.type === "percent"
                          ? `${rule.value}%`
                          : `Rs ${rule.value}`}
                        {active ? " · active" : " · inactive"}
                        {` · ${counts.productCount} target${counts.productCount === 1 ? "" : "s"}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {selected ? (
            <div className="space-y-5">
              {conflicts.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <p className="font-semibold">Assignment conflicts</p>
                  <ul className="mt-1 list-disc pl-5">
                    {conflicts.map((c) => (
                      <li key={c.key}>
                        Product {c.productId}
                        {c.variationId ? ` / var ${c.variationId}` : ""} — rules{" "}
                        {c.ruleIds.join(", ")}. Resolver will apply none.
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {broadTargetWarning ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  <p className="font-semibold">Narrow targets before enabling</p>
                  <p className="mt-1">{broadTargetWarning}</p>
                  <p className="mt-1 text-xs">
                    Existing selections are preserved until you change them.
                    Use search + checkboxes, or Clear selection, then save and
                    Publish.
                  </p>
                </div>
              ) : null}

              <Card title="Rule details">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Internal name">
                    <input
                      className={inputClass}
                      value={selected.internalName}
                      onChange={(e) =>
                        patchSelected({ internalName: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Discount label (from value)">
                    <input
                      className={`${inputClass} bg-slate-50 text-slate-700`}
                      value={derivedBadge || "—"}
                      readOnly
                      aria-readonly
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Generated from the percent/amount above. Not editable, so
                      badges cannot drift from the real discount.
                    </p>
                  </Field>
                  <Field label="Campaign label (optional)">
                    <input
                      className={inputClass}
                      value={selected.dealLabel}
                      onChange={(e) =>
                        patchSelected({ dealLabel: e.target.value })
                      }
                      placeholder="e.g. Festival Offer"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Separate storefront label (not a percent). Example:
                      “Festival Offer”.
                    </p>
                  </Field>
                  <Field label="Type">
                    <select
                      className={inputClass}
                      value={selected.type}
                      onChange={(e) =>
                        patchSelected({
                          type:
                            e.target.value === "fixed" ? "fixed" : "percent",
                        })
                      }
                    >
                      <option value="percent">Percent</option>
                      <option value="fixed">Fixed (PKR)</option>
                    </select>
                  </Field>
                  <Field
                    label={
                      selected.type === "percent"
                        ? "Percent (1–99)"
                        : "Amount (PKR)"
                    }
                  >
                    <input
                      type="number"
                      className={inputClass}
                      value={selected.value}
                      onChange={(e) =>
                        patchSelected({ value: Number(e.target.value) || 0 })
                      }
                    />
                  </Field>
                  <Field label="Starts on (YYYY-MM-DD)">
                    <input
                      className={inputClass}
                      value={selected.startsOn || ""}
                      onChange={(e) =>
                        patchSelected({
                          startsOn: e.target.value.trim() || null,
                        })
                      }
                      placeholder="blank = already started"
                    />
                  </Field>
                  <Field label="Ends on (YYYY-MM-DD)">
                    <input
                      className={inputClass}
                      value={selected.endsOn || ""}
                      onChange={(e) =>
                        patchSelected({
                          endsOn: e.target.value.trim() || null,
                        })
                      }
                      placeholder="blank = open-ended"
                    />
                  </Field>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Toggle
                    label="Enabled"
                    checked={selected.enabled}
                    onChange={(enabled) => {
                      if (enabled && selected.assignments.length === 0) {
                        return;
                      }
                      if (
                        enabled &&
                        selected.assignments.length >= 20 &&
                        !confirm(
                          `Enable this rule for ${selected.assignments.length} saved targets? Only do this after the list matches the intended campaign products.`,
                        )
                      ) {
                        return;
                      }
                      patchSelected({ enabled });
                    }}
                  />
                  <div className="text-sm text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-800">
                        Selected targets:
                      </span>{" "}
                      {targetCounts.productCount} product
                      {targetCounts.productCount === 1 ? "" : "s"}
                      {targetCounts.variationCount
                        ? ` / ${targetCounts.variationCount} variation${
                            targetCounts.variationCount === 1 ? "" : "s"
                          }`
                        : ""}
                      {targetCounts.wholeProductCount
                        ? ` (${targetCounts.wholeProductCount} whole-product)`
                        : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      Currently eligible if enabled now: {eligiblePreviewCount}
                      {skippedPreviewCount
                        ? ` · skipped ${skippedPreviewCount}`
                        : ""}
                      {selected.assignments.length === 0
                        ? " · empty selection = no products"
                        : ""}
                    </p>
                  </div>
                  {fieldError ? (
                    <p className="text-sm text-red-600">{fieldError}</p>
                  ) : null}
                  <button
                    type="button"
                    className={`${btnDanger} ${btnSmall} ml-auto`}
                    onClick={() => {
                      updateRules(
                        p.rules.filter((r) => r.id !== selected.id),
                      );
                      setSelectedId(null);
                    }}
                  >
                    Delete rule
                  </button>
                </div>
              </Card>

              <Card title="Target products">
                <p className="mb-3 text-xs text-slate-500">
                  Tick products or variations to discount. Selection only
                  changes targeting — never product availability. Whole-product
                  targets cover sellable variations; a single variation never
                  discounts siblings. Search keeps your current selection.
                  After Remove / uncheck, click Save draft then Publish — the
                  storefront keeps the old discount until publish succeeds.
                </p>

                <div className="mb-3 flex flex-wrap items-end gap-2">
                  <div className="min-w-[12rem] flex-1">
                    <Field label="Search catalog">
                      <input
                        className={inputClass}
                        value={targetQuery}
                        onChange={(e) => setTargetQuery(e.target.value)}
                        placeholder="Name, SKU, or ID…"
                      />
                    </Field>
                  </div>
                  <div
                    className="inline-flex rounded-lg border border-slate-200 p-0.5"
                    role="group"
                    aria-label="Catalog filter"
                  >
                    <button
                      type="button"
                      className={`${btnSmall} ${
                        catalogFilter === "all"
                          ? btnPrimary
                          : `${btnSecondary} !border-0`
                      }`}
                      onClick={() => setCatalogFilter("all")}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className={`${btnSmall} ${
                        catalogFilter === "selected"
                          ? btnPrimary
                          : `${btnSecondary} !border-0`
                      }`}
                      onClick={() => setCatalogFilter("selected")}
                    >
                      Selected ({selected.assignments.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    className={`${btnSecondary} ${btnSmall}`}
                    onClick={clearAllTargets}
                    disabled={selected.assignments.length === 0}
                  >
                    Clear selection
                  </button>
                </div>

                <div className="mb-4 max-h-[28rem] overflow-y-auto rounded-xl border border-slate-200">
                  {filteredCatalog.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-slate-500">
                      {catalogFilter === "selected"
                        ? "No selected targets match this search."
                        : "No catalog rows match this search."}
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {filteredCatalog.map((t) => {
                        const checked = selectedKeys.has(t.key);
                        const evaled = evaluateTargetStatus(
                          t,
                          selected,
                          conflictKeys,
                          today,
                        );
                        return (
                          <li key={t.key}>
                            <label
                              className={`flex cursor-pointer items-start gap-2.5 px-2.5 py-2 text-sm sm:gap-3 sm:px-3 ${
                                checked
                                  ? "border-l-[3px] border-l-[#f4a7b9] bg-[#fff1f5]"
                                  : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="mt-4 shrink-0"
                                checked={checked}
                                onChange={(e) =>
                                  setAssignmentSelected(
                                    t.productId,
                                    t.variationId,
                                    e.target.checked,
                                  )
                                }
                              />
                              <TargetThumb src={t.image} alt={t.imageAlt} />
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-medium leading-snug text-slate-800">
                                    {t.name}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                      t.kind === "variation"
                                        ? "bg-sky-50 text-sky-800"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {t.kind === "variation"
                                      ? "Variation"
                                      : "Product"}
                                  </span>
                                </span>
                                <span className="mt-0.5 block text-xs text-slate-500">
                                  SKU {t.sku}
                                  {t.variationLabel
                                    ? ` · ${t.variationLabel}`
                                    : t.kind === "product"
                                      ? " · Whole product"
                                      : ""}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <span className="text-xs font-medium text-slate-700">
                                    {formatMoney(t.basePrice)}
                                  </span>
                                  <StatusPill {...evaled} />
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                {catalogFilter === "all" &&
                !targetQuery.trim() &&
                catalogTargets.length > 80 ? (
                  <p className="mb-3 text-xs text-slate-500">
                    Showing first 80 catalog rows — type to search the full
                    list. Selection is preserved while searching.
                  </p>
                ) : null}

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800">
                      Selected items ({selected.assignments.length})
                    </p>
                    <input
                      className={`${inputClass} !w-auto min-w-[10rem] !py-1 text-xs`}
                      value={selectedListFilter}
                      onChange={(e) => setSelectedListFilter(e.target.value)}
                      placeholder="Filter selected…"
                    />
                  </div>
                  {selected.assignments.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No products selected. Empty selection means no discount
                      targets.
                    </p>
                  ) : (
                    <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                      {selectedListRows.map((row) => (
                        <li
                          key={row.key}
                          className="flex items-center gap-2 rounded-lg border border-[#f4a7b9]/60 bg-[#fff1f5] px-2 py-1.5 text-sm"
                        >
                          <TargetThumb
                            src={row.image}
                            alt={row.imageAlt}
                            compact
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-slate-800">
                              {row.name}
                            </span>
                            <span className="block truncate text-xs text-slate-500">
                              SKU {row.sku}
                              {row.variationLabel
                                ? ` · ${row.variationLabel}`
                                : " · Whole product"}
                              {` · ${row.kind === "variation" ? "Variation" : "Product"}`}
                            </span>
                          </span>
                          <button
                            type="button"
                            className={`${btnDanger} ${btnSmall}`}
                            onClick={() =>
                              setAssignmentSelected(
                                row.productId,
                                row.variationId,
                                false,
                              )
                            }
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>

              <Card title="Price preview">
                <p className="mb-3 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    Selected targets
                  </span>{" "}
                  are every saved assignment.{" "}
                  <span className="font-semibold text-slate-700">
                    Eligible now
                  </span>{" "}
                  are those that would receive the discount if this rule is
                  enabled and published (skips OOS, existing sales, conflicts).
                </p>
                <p className="mb-3 text-sm text-slate-600">
                  Selected {previewLines.length} · Eligible{" "}
                  {eligiblePreviewCount} · Skipped {skippedPreviewCount}
                </p>
                <div className={tableWrap}>
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th className={thClass}>Product</th>
                        <th className={thClass}>Original</th>
                        <th className={thClass}>Resulting</th>
                        <th className={thClass}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewLines.length === 0 ? (
                        <tr>
                          <td className={tdClass} colSpan={4}>
                            No assignments to preview.
                          </td>
                        </tr>
                      ) : (
                        previewLines.slice(0, 100).map((line) => (
                          <tr key={line.key}>
                            <td className={tdClass}>
                              <span className="flex items-start gap-2">
                                <TargetThumb
                                  src={line.image}
                                  alt={line.imageAlt}
                                  compact
                                />
                                <span className="min-w-0">
                                  <span className="block font-medium text-slate-800">
                                    {line.name}
                                  </span>
                                  <span className="block text-xs text-slate-500">
                                    SKU {line.sku}
                                    {line.variationLabel
                                      ? ` · ${line.variationLabel}`
                                      : " · Whole product"}
                                  </span>
                                </span>
                              </span>
                            </td>
                            <td className={tdClass}>
                              {formatMoney(line.current)}
                            </td>
                            <td className={tdClass}>
                              {formatMoney(line.resulting)}
                            </td>
                            <td className={tdClass}>
                              <StatusPill
                                status={line.status}
                                reason={line.reason}
                                resulting={line.resulting}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {previewLines.length > 100 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Showing first 100 preview rows of {previewLines.length}.
                  </p>
                ) : null}
              </Card>
            </div>
          ) : (
            <Card title="Select a rule">
              <p className="text-sm text-slate-600">
                Create a rule to assign products without rewriting base prices.
              </p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
