"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AGE_MONTH_PRESETS,
  AGE_QUERY_PARAM,
  ageMonthOptions,
  formatBabyAgeLabel,
  parseAgeMonthsParam,
  pathsExcludedFromAgePopup,
  readLastActiveAt,
  readStoredAgePreference,
  readVisitPromptShown,
  shouldPromptBabyAgePopup,
  writeLastActiveAt,
  writeStoredAgePreference,
  writeVisitPromptShown,
} from "@/lib/baby-age";

const SHOW_DELAY_MS = 900;
const ACTIVITY_THROTTLE_MS = 30_000;

export function AgePopup() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);

  const [open, setOpen] = useState(false);
  const [openClass, setOpenClass] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const closingRef = useRef(false);
  const lastTouchRef = useRef(0);

  useEffect(() => {
    if (pathsExcludedFromAgePopup(pathname)) {
      writeLastActiveAt();
      return;
    }

    const urlAge = parseAgeMonthsParam(
      searchParams.get(AGE_QUERY_PARAM) || undefined,
    );
    if (urlAge != null) {
      writeStoredAgePreference({ status: "selected", ageMonths: urlAge });
      writeVisitPromptShown(true);
      writeLastActiveAt();
      return;
    }

    const shouldShow = shouldPromptBabyAgePopup({
      pathname,
      urlAge,
      visitShown: readVisitPromptShown(),
      lastActiveAt: readLastActiveAt(),
    });

    if (!shouldShow) {
      writeLastActiveAt();
      return;
    }

    const stored = readStoredAgePreference();
    const timer = window.setTimeout(() => {
      if (stored?.status === "selected") {
        setSelected(stored.ageMonths);
      }
      writeVisitPromptShown(true);
      writeLastActiveAt();
      setOpen(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, searchParams]);

  useEffect(() => {
    function recordActivity() {
      const now = Date.now();
      if (now - lastTouchRef.current < ACTIVITY_THROTTLE_MS) return;
      lastTouchRef.current = now;
      writeLastActiveAt(now);
    }

    function onVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (open || pathsExcludedFromAgePopup(pathname)) return;
      const urlAge = parseAgeMonthsParam(
        searchParams.get(AGE_QUERY_PARAM) || undefined,
      );
      if (
        shouldPromptBabyAgePopup({
          pathname,
          urlAge,
          visitShown: readVisitPromptShown(),
          lastActiveAt: readLastActiveAt(),
        })
      ) {
        const stored = readStoredAgePreference();
        if (stored?.status === "selected") {
          setSelected(stored.ageMonths);
        }
        writeVisitPromptShown(true);
        writeLastActiveAt();
        setOpen(true);
      } else {
        writeLastActiveAt();
      }
    }

    window.addEventListener("pointerdown", recordActivity, { passive: true });
    window.addEventListener("keydown", recordActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pointerdown", recordActivity);
      window.removeEventListener("keydown", recordActivity);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [open, pathname, searchParams]);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => setOpenClass(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const nodes = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      prevFocus.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function closeVisual(then?: () => void) {
    if (closingRef.current) return;
    closingRef.current = true;
    setOpenClass(false);
    window.setTimeout(() => {
      setOpen(false);
      closingRef.current = false;
      then?.();
    }, 220);
  }

  function dismiss() {
    writeStoredAgePreference({ status: "dismissed" });
    writeVisitPromptShown(true);
    writeLastActiveAt();
    closeVisual();
  }

  function browseAll() {
    writeStoredAgePreference({ status: "dismissed" });
    writeVisitPromptShown(true);
    writeLastActiveAt();
    closeVisual(() => {
      router.push("/search");
    });
  }

  function showProducts() {
    if (selected == null) return;
    writeStoredAgePreference({ status: "selected", ageMonths: selected });
    writeVisitPromptShown(true);
    writeLastActiveAt();
    closeVisual(() => {
      const targetPath = pathname.startsWith("/category/")
        ? pathname
        : "/search";
      router.push(`${targetPath}?${AGE_QUERY_PARAM}=${selected}`);
    });
  }

  if (typeof document === "undefined" || !open) return null;

  return createPortal(
    <div
      className={`pb-modal-root fixed inset-0 z-[110] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4 ${
        openClass ? "is-open" : ""
      }`}
      role="presentation"
      onClick={dismiss}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="pb-modal-panel relative w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full text-pb-charcoal hover:bg-pb-blush focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-pink"
          aria-label="Close"
          onClick={dismiss}
        >
          <span aria-hidden="true" className="text-xl leading-none">
            ×
          </span>
        </button>

        <h2
          id={titleId}
          className="pr-10 font-display text-xl font-bold text-pb-charcoal"
        >
          Shop for Your Baby
        </h2>
        <p id={descId} className="mt-1.5 text-sm text-pb-muted">
          Select your baby’s age in completed months to see verified suitable
          products.
        </p>

        <fieldset className="mt-4">
          <legend className="sr-only">Baby’s age in completed months</legend>
          <div className="flex flex-wrap gap-2">
            {AGE_MONTH_PRESETS.map((preset) => {
              const active = selected === preset.months;
              return (
                <button
                  key={preset.months}
                  type="button"
                  className={`min-h-10 rounded-2xl border px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? "border-pb-pink bg-pb-blush text-pb-pink"
                      : "border-pb-border bg-white text-pb-charcoal hover:border-pb-pink"
                  }`}
                  aria-pressed={active}
                  onClick={() => setSelected(preset.months)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <label className="mt-3 block text-xs font-semibold text-pb-muted">
            Or choose exact months
            <select
              className="pb-input mt-1 w-full text-sm text-pb-charcoal"
              value={selected ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setSelected(v === "" ? null : Number(v));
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
        </fieldset>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            className="pb-btn pb-btn-primary min-h-11 w-full"
            disabled={selected == null}
            onClick={showProducts}
          >
            Show Products
          </button>
          <button
            type="button"
            className="min-h-10 text-sm font-semibold text-pb-muted hover:text-pb-pink"
            onClick={browseAll}
          >
            Browse All Products
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
