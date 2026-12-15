"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DocToolbar,
  Field,
  inputClass,
  useCmsDocument,
} from "@/components/admin/StructuredDocForm";
import { MediaPicker } from "@/components/admin/MediaPicker";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  Card,
  Loading,
  Toggle,
} from "@/components/admin/AdminUi";
import { PromoPopupPanel } from "@/components/shop/PromoPopupPanel";
import { apiFetch } from "@/lib/client-fetch";
import {
  createEmptyPromoCampaign,
  deriveCampaignStatus,
  normalizePromoCampaignsPayload,
} from "@/lib/cms/promo-campaigns-shared";
import {
  campaignOffersHref,
  explainCampaignOfferGap,
  summarizeCampaignOffer,
} from "@/lib/cms/promo-offer-summary";
import { normalizeDiscountRulesPayload } from "@/lib/cms/discount-rules-shared";
import type {
  DiscountRule,
  DiscountRulesPayload,
  PromoCampaign,
  PromoCampaignsPayload,
} from "@/lib/cms/types";
import { storeTodayDateString } from "@/lib/store-time";

function newCampaignId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `promo_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `promo_${Date.now().toString(36)}`;
}

function statusLabel(status: ReturnType<typeof deriveCampaignStatus>) {
  switch (status) {
    case "active":
      return "Active";
    case "scheduled":
      return "Scheduled";
    case "expired":
      return "Expired";
    default:
      return "Disabled";
  }
}

function statusClass(status: ReturnType<typeof deriveCampaignStatus>) {
  switch (status) {
    case "active":
      return "bg-emerald-50 text-emerald-800";
    case "scheduled":
      return "bg-sky-50 text-sky-800";
    case "expired":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-amber-50 text-amber-800";
  }
}

function ruleMatchesQuery(rule: DiscountRule, q: string): boolean {
  if (!q) return true;
  const hay = [
    rule.internalName,
    rule.badgeLabel,
    rule.dealLabel,
    rule.id,
    rule.type,
    String(rule.value),
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function ruleSummaryLine(rule: DiscountRule): string {
  const amount =
    rule.type === "percent"
      ? `${rule.value}%`
      : `Rs ${Math.round(rule.value).toLocaleString("en-PK")}`;
  const products = rule.assignments.length;
  return `${amount} · ${products} product${products === 1 ? "" : "s"}`;
}

export default function AdminPromotionsPage() {
  const doc = useCmsDocument<PromoCampaignsPayload>("promo_campaigns");
  const raw = doc.payload;
  const p = useMemo(
    () =>
      raw ? normalizePromoCampaignsPayload(raw, { preserveInput: true }) : null,
    [raw],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [discountRules, setDiscountRules] = useState<DiscountRule[]>([]);
  const [rulesLoadError, setRulesLoadError] = useState<string | null>(null);
  const [ruleQuery, setRuleQuery] = useState("");
  const today = storeTodayDateString();

  useEffect(() => {
    let cancelled = false;
    async function loadRules() {
      try {
        const res = await apiFetch(
          `/api/admin/cms/documents/${encodeURIComponent("discount_rules")}`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load rules");
        if (cancelled) return;
        const normalized = normalizeDiscountRulesPayload(
          data.payload as DiscountRulesPayload,
        );
        setDiscountRules(normalized.rules);
        setRulesLoadError(null);
      } catch (e) {
        if (!cancelled) {
          setRulesLoadError(
            e instanceof Error ? e.message : "Failed to load discount rules",
          );
        }
      }
    }
    void loadRules();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected =
    p?.campaigns.find((c) => c.id === selectedId) || p?.campaigns[0] || null;

  const offerSummary = useMemo(() => {
    if (!selected) return null;
    return summarizeCampaignOffer(selected, discountRules, today);
  }, [selected, discountRules, today]);

  const offerGap = useMemo(() => {
    if (!selected) return null;
    return explainCampaignOfferGap(selected, discountRules, today);
  }, [selected, discountRules, today]);

  const linkedRules = useMemo(() => {
    if (!selected) return [];
    const linked = new Set(selected.discountRuleIds);
    return discountRules.filter((r) => linked.has(r.id));
  }, [selected, discountRules]);

  const searchableRules = useMemo(() => {
    const q = ruleQuery.trim().toLowerCase();
    const linked = new Set(selected?.discountRuleIds || []);
    return discountRules
      .filter((r) => !linked.has(r.id) && ruleMatchesQuery(r, q))
      .slice(0, 40);
  }, [discountRules, selected, ruleQuery]);

  function updateCampaigns(campaigns: PromoCampaign[]) {
    if (!p) return;
    doc.update({ campaigns });
  }

  function patchSelected(patch: Partial<PromoCampaign>) {
    if (!p || !selected) return;
    updateCampaigns(
      p.campaigns.map((c) => (c.id === selected.id ? { ...c, ...patch } : c)),
    );
  }

  function addCampaign() {
    if (!p) return;
    const next = createEmptyPromoCampaign(newCampaignId());
    updateCampaigns([next, ...p.campaigns]);
    setSelectedId(next.id);
  }

  function removeSelected() {
    if (!p || !selected) return;
    if (!confirm(`Delete campaign “${selected.title || selected.id}”?`)) return;
    const next = p.campaigns.filter((c) => c.id !== selected.id);
    updateCampaigns(next);
    setSelectedId(next[0]?.id ?? null);
  }

  function linkRule(ruleId: string) {
    if (!selected) return;
    if (selected.discountRuleIds.includes(ruleId)) return;
    patchSelected({
      discountRuleIds: [...selected.discountRuleIds, ruleId],
    });
  }

  function unlinkRule(ruleId: string) {
    if (!selected) return;
    patchSelected({
      discountRuleIds: selected.discountRuleIds.filter((id) => id !== ruleId),
    });
  }

  const previewHref = selected
    ? `/?preview=1&promoPreview=${encodeURIComponent(selected.id)}`
    : "/?preview=1";

  const selectedStatus = selected
    ? deriveCampaignStatus(selected, today)
    : null;

  return (
    <div className="space-y-5">
      <DocToolbar
        title="Promotional popups"
        description="Festival and deal campaigns for the storefront popup. Link Discount Rules to derive the offer figure and /offers destination — this does not change product prices by itself. Dates use Asia/Karachi."
        meta={doc.meta}
        dirty={doc.dirty}
        busy={doc.busy}
        error={doc.error}
        ok={doc.ok}
        onSave={doc.saveDraft}
        onPublish={doc.publish}
        previewHref={previewHref}
      />
      {!p ? (
        doc.error ? null : (
          <Loading />
        )
      ) : (
        <div className="grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)_minmax(280px,360px)]">
          <Card
            title="Campaigns"
            description="Enabled campaigns appear during their date window."
            actions={
              <button type="button" className={btnPrimary} onClick={addCampaign}>
                + New
              </button>
            }
          >
            {p.campaigns.length === 0 ? (
              <p className="text-sm text-slate-500">No campaigns yet.</p>
            ) : (
              <ul className="space-y-1">
                {p.campaigns.map((c) => {
                  const active = (selected?.id || selectedId) === c.id;
                  const status = deriveCampaignStatus(c, today);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                          active
                            ? "bg-pink-50 font-semibold text-pb-pink"
                            : "text-slate-800 hover:bg-slate-50"
                        }`}
                        onClick={() => setSelectedId(c.id)}
                      >
                        <span className="block truncate">
                          {c.title || "Untitled campaign"}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-normal text-slate-500">
                          <span
                            className={`rounded-full px-1.5 py-0.5 ${statusClass(status)}`}
                          >
                            {statusLabel(status)}
                          </span>
                          <span>priority {c.priority}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {doc.dirty ? (
              <p className="mt-3 text-xs font-medium text-amber-700">
                Draft changes unpublished
              </p>
            ) : null}
          </Card>

          {selected ? (
            <div className="space-y-4">
              <Card
                title={selected.title || "Edit campaign"}
                description={`ID: ${selected.id}`}
                actions={
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={removeSelected}
                  >
                    Delete
                  </button>
                }
              >
                {selectedStatus ? (
                  <p className="mb-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(selectedStatus)}`}
                    >
                      {statusLabel(selectedStatus)}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      Store today: {today} (Asia/Karachi)
                    </span>
                  </p>
                ) : null}

                <div className="space-y-5">
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-800">Content</h3>
                    <Field label="Campaign heading">
                      <input
                        className={inputClass}
                        value={selected.title}
                        onChange={(e) => patchSelected({ title: e.target.value })}
                      />
                    </Field>
                    <Field label="Short message">
                      <textarea
                        className={`${inputClass} min-h-24`}
                        value={selected.message}
                        onChange={(e) =>
                          patchSelected({ message: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Campaign badge (optional)">
                      <input
                        className={inputClass}
                        value={selected.offerBadge}
                        onChange={(e) =>
                          patchSelected({ offerBadge: e.target.value })
                        }
                        placeholder="e.g. Festival special"
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="CTA label">
                        <input
                          className={inputClass}
                          value={selected.ctaLabel}
                          onChange={(e) =>
                            patchSelected({ ctaLabel: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="CTA link">
                        <input
                          className={inputClass}
                          value={selected.ctaHref}
                          onChange={(e) =>
                            patchSelected({ ctaHref: e.target.value })
                          }
                          placeholder="/offers/… or https://…"
                        />
                      </Field>
                    </div>
                    <button
                      type="button"
                      className={`${btnSecondary} text-xs`}
                      onClick={() =>
                        patchSelected({
                          ctaHref: campaignOffersHref(selected.id),
                          ctaLabel: selected.ctaLabel || "Shop the offers",
                        })
                      }
                    >
                      Use campaign offers destination
                    </button>
                    <p className="text-xs text-slate-500">
                      Existing CTA links are preserved until you change them.
                      /sale lists newly published products — not this campaign.
                    </p>
                  </section>

                  <section className="space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">
                      Linked Discount Rules
                    </h3>
                    <p className="text-xs text-slate-500">
                      Offer % / amount is derived from currently effective
                      discounts on assigned products — never from badge text.
                    </p>
                    {rulesLoadError ? (
                      <p className="text-sm text-red-600">{rulesLoadError}</p>
                    ) : null}
                    {linkedRules.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No rules linked yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {linkedRules.map((rule) => (
                          <li
                            key={rule.id}
                            className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {rule.internalName || rule.id}
                              </p>
                              <p className="text-xs text-slate-500">
                                {ruleSummaryLine(rule)}
                                {!rule.enabled ? " · disabled" : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              className={`${btnDanger} !px-2 !py-1 text-xs`}
                              onClick={() => unlinkRule(rule.id)}
                            >
                              Unlink
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {offerGap ? (
                      <div
                        className={`rounded-lg px-3 py-2 text-xs ${
                          offerGap.code === "has_offer"
                            ? "bg-emerald-50 text-emerald-900"
                            : "bg-amber-50 text-amber-950"
                        }`}
                      >
                        <p className="font-semibold">
                          {offerGap.code === "has_offer"
                            ? "Resolved storefront offer"
                            : "Numeric offer hidden on storefront"}
                        </p>
                        <p className="mt-1 leading-relaxed">{offerGap.message}</p>
                        {offerSummary && offerSummary.kind !== "none" ? (
                          <p className="mt-1 font-medium">
                            Preview figure: {offerSummary.ariaLabel}
                            {offerSummary.prefix
                              ? ` (${offerSummary.prefix})`
                              : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    <Field label="Search Discount Rules">
                      <input
                        className={inputClass}
                        value={ruleQuery}
                        onChange={(e) => setRuleQuery(e.target.value)}
                        placeholder="Name, badge, %, id…"
                      />
                    </Field>
                    <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                      {searchableRules.length === 0 ? (
                        <li className="px-2 py-1 text-xs text-slate-500">
                          No matching rules.
                        </li>
                      ) : (
                        searchableRules.map((rule) => (
                          <li key={rule.id}>
                            <button
                              type="button"
                              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-pink-50"
                              onClick={() => linkRule(rule.id)}
                            >
                              <span className="min-w-0 truncate font-medium text-slate-800">
                                {rule.internalName || rule.id}
                              </span>
                              <span className="shrink-0 text-xs text-slate-500">
                                {ruleSummaryLine(rule)}
                              </span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                    <a
                      className="text-xs font-semibold text-pb-pink hover:underline"
                      href="/admin/products/discount-rules"
                    >
                      Manage Discount Rules →
                    </a>
                  </section>

                  <section className="space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">
                      Appearance
                    </h3>
                    <MediaPicker
                      label="Campaign image (optional)"
                      value={selected.image}
                      alt={selected.imageAlt}
                      onChange={({ src, alt }) =>
                        patchSelected({
                          image: src,
                          imageAlt: alt ?? selected.imageAlt,
                        })
                      }
                    />
                    <Field label="Image presentation">
                      <select
                        className={inputClass}
                        value={selected.imageFit || "contain"}
                        onChange={(e) =>
                          patchSelected({
                            imageFit:
                              e.target.value === "cover" ? "cover" : "contain",
                          })
                        }
                      >
                        <option value="contain">
                          Product image — contain (show full product)
                        </option>
                        <option value="cover">
                          Lifestyle image — cover (fill &amp; crop)
                        </option>
                      </select>
                    </Field>
                    {selected.imageFit === "cover" ? (
                      <Field label="Image focal point (CSS object-position)">
                        <input
                          className={inputClass}
                          value={selected.imageObjectPosition}
                          onChange={(e) =>
                            patchSelected({
                              imageObjectPosition: e.target.value,
                            })
                          }
                          placeholder="50% 40%"
                        />
                      </Field>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Contain mode shows the whole product on a soft blush
                        background with an organic shape.
                      </p>
                    )}
                  </section>

                  <section className="space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">
                      Schedule
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Start date (Asia/Karachi)">
                        <input
                          type="date"
                          className={inputClass}
                          value={selected.startsOn || ""}
                          onChange={(e) =>
                            patchSelected({
                              startsOn: e.target.value.trim() || null,
                            })
                          }
                        />
                      </Field>
                      <Field label="End date (optional)">
                        <input
                          type="date"
                          className={inputClass}
                          value={selected.endsOn || ""}
                          onChange={(e) =>
                            patchSelected({
                              endsOn: e.target.value.trim() || null,
                            })
                          }
                        />
                      </Field>
                    </div>
                    <p className="text-xs text-slate-500">
                      Countdown on the storefront appears only when an end date
                      is set. Inclusive calendar days in Asia/Karachi.
                    </p>
                  </section>

                  <section className="space-y-3 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">
                      Display rules
                    </h3>
                    <Toggle
                      label="Enabled (after publish)"
                      checked={selected.enabled}
                      onChange={(enabled) => patchSelected({ enabled })}
                    />
                    <Field label="Priority">
                      <input
                        type="number"
                        className={inputClass}
                        value={selected.priority}
                        onChange={(e) =>
                          patchSelected({
                            priority: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </Field>
                    <p className="text-xs text-slate-500">
                      Overlapping enabled campaigns: highest priority wins.
                      Hidden on checkout, account, and admin paths. Coordinates
                      with age popup and other modals.
                    </p>
                    <a
                      className={btnSecondary}
                      href={previewHref}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open authenticated storefront preview
                    </a>
                  </section>
                </div>
              </Card>
            </div>
          ) : (
            <Card title="No campaign selected">
              <p className="text-sm text-slate-500">
                Create a campaign to configure content, appearance, schedule and
                display rules.
              </p>
            </Card>
          )}

          <Card
            title="Live preview"
            description="Same storefront panel component."
            actions={
              <div className="flex gap-1">
                <button
                  type="button"
                  className={`${btnSecondary} !px-2 !py-1 text-xs ${
                    previewMode === "desktop" ? "!bg-slate-100" : ""
                  }`}
                  onClick={() => setPreviewMode("desktop")}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} !px-2 !py-1 text-xs ${
                    previewMode === "mobile" ? "!bg-slate-100" : ""
                  }`}
                  onClick={() => setPreviewMode("mobile")}
                >
                  Mobile
                </button>
              </div>
            }
          >
            {selected ? (
              <div
                className={`mx-auto overflow-hidden rounded-xl bg-slate-100 p-3 ${
                  previewMode === "mobile" ? "max-w-[360px]" : "max-w-full"
                }`}
              >
                <div
                  className={
                    previewMode === "desktop"
                      ? "pb-promo-dialog relative max-h-[560px] w-full max-w-[900px] overflow-hidden rounded-2xl"
                      : "pb-promo-dialog relative max-h-[90dvh] w-full max-w-full overflow-hidden rounded-2xl"
                  }
                >
                  <PromoPopupPanel
                    campaign={selected}
                    offerSummary={offerSummary}
                    preview
                    layoutMode={previewMode}
                    onDismiss={() => undefined}
                  />
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a campaign.</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
