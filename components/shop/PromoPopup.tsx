"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readStoredAgePreference } from "@/lib/baby-age";
import {
  pathsExcludedFromPromoPopup,
  PROMO_DISMISS_SESSION_KEY,
  readDismissedPromoIds,
  writeDismissedPromoIds,
} from "@/lib/cms/promo-campaigns-shared";
import type { CampaignOfferSummary } from "@/lib/cms/promo-offer-summary";
import type { PromoCampaign } from "@/lib/cms/types";
import { PromoPopupPanel } from "@/components/shop/PromoPopupPanel";

const SHOW_DELAY_MS = 1200;
const AGE_WAIT_MS = 400;

type Props = {
  campaign: PromoCampaign | null;
  offerSummary?: CampaignOfferSummary | null;
  /** When true, skip age wait / dismiss checks (screenshot + CMS preview links). */
  forcePreview?: boolean;
};

function anyBlockingModalOpen(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[aria-modal="true"]'));
}

function agePreferenceReady(): boolean {
  return readStoredAgePreference() != null;
}

export function PromoPopup({
  campaign,
  offerSummary = null,
  forcePreview = false,
}: Props) {
  const pathname = usePathname() || "/";
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const closingRef = useRef(false);
  const decidedRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [openClass, setOpenClass] = useState(false);

  const campaignKey = campaign?.id ?? "";

  useEffect(() => {
    decidedRef.current = false;
    closingRef.current = false;
    setOpen(false);
    setOpenClass(false);
  }, [campaignKey, pathname]);

  useEffect(() => {
    if (!campaign) return;
    if (pathsExcludedFromPromoPopup(pathname)) return;

    let cancelled = false;
    let poll: number | undefined;
    decidedRef.current = false;

    function tryOpen() {
      if (cancelled || decidedRef.current || !campaign) return;
      if (pathsExcludedFromPromoPopup(pathname)) return;
      if (!forcePreview && anyBlockingModalOpen()) {
        poll = window.setTimeout(tryOpen, AGE_WAIT_MS);
        return;
      }
      if (!forcePreview && !agePreferenceReady()) {
        poll = window.setTimeout(tryOpen, AGE_WAIT_MS);
        return;
      }
      if (!forcePreview) {
        try {
          const dismissed = readDismissedPromoIds(
            sessionStorage.getItem(PROMO_DISMISS_SESSION_KEY),
          );
          if (dismissed.has(campaign.id)) {
            decidedRef.current = true;
            return;
          }
        } catch {
          // sessionStorage unavailable
        }
      }
      decidedRef.current = true;
      setOpen(true);
    }

    const timer = window.setTimeout(tryOpen, forcePreview ? 300 : SHOW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (poll) window.clearTimeout(poll);
    };
  }, [campaignKey, campaign, pathname, forcePreview]);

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

  function markDismissed() {
    if (!campaign || forcePreview) return;
    try {
      const dismissed = readDismissedPromoIds(
        sessionStorage.getItem(PROMO_DISMISS_SESSION_KEY),
      );
      dismissed.add(campaign.id);
      sessionStorage.setItem(
        PROMO_DISMISS_SESSION_KEY,
        writeDismissedPromoIds(dismissed),
      );
    } catch {
      // ignore
    }
  }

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
    markDismissed();
    closeVisual();
  }

  if (!campaign || !open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`pb-modal-root fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4 ${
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
        className="pb-modal-panel pb-promo-dialog relative flex max-h-[90dvh] w-full max-w-[900px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[var(--pb-shadow-card-hover)] sm:max-h-[min(88vh,560px)] sm:w-[min(100%,900px)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <PromoPopupPanel
          campaign={campaign}
          offerSummary={offerSummary}
          titleId={titleId}
          descId={descId}
          closeRef={closeRef}
          onDismiss={dismiss}
          onCta={markDismissed}
        />
      </div>
    </div>,
    document.body,
  );
}
