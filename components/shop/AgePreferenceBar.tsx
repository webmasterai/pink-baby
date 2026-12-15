"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AGE_MONTH_PRESETS,
  AGE_QUERY_PARAM,
  ageMonthOptions,
  formatBabyAgeLabel,
  normalizeAgeMonths,
  readStoredAgePreference,
  writeStoredAgePreference,
} from "@/lib/baby-age";
import { buildFilterHref, type FilterState } from "@/lib/catalog-query";

type Props = {
  basePath: string;
  state: FilterState;
};

export function AgePreferenceBar({ basePath, state }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [editingManual, setEditingManual] = useState(false);
  const changeAgeRequested = searchParams.get("changeAge") === "1";
  const editing = editingManual || changeAgeRequested;

  const urlAge =
    state.ageMonths === "" ? null : normalizeAgeMonths(state.ageMonths);

  useEffect(() => {
    if (urlAge == null) return;
    writeStoredAgePreference({ status: "selected", ageMonths: urlAge });
  }, [urlAge]);

  useEffect(() => {
    if (urlAge != null) return;
    if (searchParams.has(AGE_QUERY_PARAM)) return;
    if (searchParams.get("changeAge") === "1") return;
    const stored = readStoredAgePreference();
    if (stored?.status !== "selected") return;
    if (
      !pathname.startsWith("/search") &&
      !pathname.startsWith("/category") &&
      pathname !== "/sale" &&
      pathname !== "/new-arrivals"
    ) {
      return;
    }
    const next = buildFilterHref(basePath, {
      ...state,
      ageMonths: stored.ageMonths,
      page: 1,
    });
    router.replace(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply once from storage
  }, []);

  if (urlAge == null && !editing) return null;

  function selectAge(months: number | "") {
    if (months === "") {
      writeStoredAgePreference({ status: "dismissed" });
      setEditingManual(false);
      router.push(
        buildFilterHref(basePath, { ...state, ageMonths: "", page: 1 }),
      );
      return;
    }
    const normalized = normalizeAgeMonths(months);
    if (normalized == null) return;
    writeStoredAgePreference({ status: "selected", ageMonths: normalized });
    setEditingManual(false);
    router.push(
      buildFilterHref(basePath, {
        ...state,
        ageMonths: normalized,
        page: 1,
      }),
    );
  }

  return (
    <div className="mb-4 rounded-2xl border border-pb-border bg-white px-4 py-3">
      {editing ? (
        <div>
          <p className="text-sm font-bold text-pb-charcoal">
            Change baby’s age (completed months)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {AGE_MONTH_PRESETS.map((preset) => (
              <button
                key={preset.months}
                type="button"
                className={`min-h-10 rounded-full border px-3 py-1.5 text-sm font-semibold ${
                  urlAge === preset.months
                    ? "border-pb-pink bg-pb-blush text-pb-pink"
                    : "border-pb-border text-pb-charcoal hover:border-pb-pink"
                }`}
                onClick={() => selectAge(preset.months)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <label className="mt-3 block max-w-xs text-xs font-semibold text-pb-muted">
            Exact months
            <select
              className="pb-input mt-1 w-full text-sm text-pb-charcoal"
              value={urlAge ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                selectAge(v === "" ? "" : Number(v));
              }}
            >
              <option value="">Select age…</option>
              {ageMonthOptions().map((m) => (
                <option key={m} value={m}>
                  {formatBabyAgeLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-10 rounded-full border border-pb-border px-3 py-1.5 text-sm font-semibold text-pb-muted hover:border-pb-pink"
              onClick={() => selectAge("")}
            >
              Browse all products
            </button>
            <button
              type="button"
              className="min-h-10 px-2 text-sm font-semibold text-pb-muted hover:text-pb-pink"
              onClick={() => {
                setEditingManual(false);
                if (changeAgeRequested) {
                  router.replace(
                    buildFilterHref(
                      basePath,
                      { ...state, page: state.page },
                      false,
                    ),
                  );
                }
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : urlAge != null ? (
        <p className="text-sm text-pb-charcoal">
          <span className="font-semibold">Baby age:</span>{" "}
          {formatBabyAgeLabel(urlAge)}
          <span className="mx-1.5 text-pb-muted" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            className="font-semibold text-pb-pink underline-offset-2 hover:underline"
            onClick={() => setEditingManual(true)}
          >
            Change
          </button>
          <span className="mx-1.5 text-pb-muted" aria-hidden="true">
            ·
          </span>
          <Link
            href={buildFilterHref(basePath, {
              ...state,
              ageMonths: "",
              page: 1,
            })}
            className="font-semibold text-pb-muted underline-offset-2 hover:text-pb-pink hover:underline"
            aria-label="Reset baby age filter"
            onClick={() => writeStoredAgePreference({ status: "dismissed" })}
          >
            Reset
          </Link>
        </p>
      ) : null}
    </div>
  );
}
