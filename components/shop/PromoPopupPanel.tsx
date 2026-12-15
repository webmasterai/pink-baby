"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import { campaignEndsAtIso } from "@/lib/cms/promo-campaigns-shared";
import type { CampaignOfferSummary } from "@/lib/cms/promo-offer-summary";
import type { PromoCampaign } from "@/lib/cms/types";

type LayoutMode = "auto" | "desktop" | "mobile";

type Props = {
  campaign: PromoCampaign;
  offerSummary?: CampaignOfferSummary | null;
  titleId?: string;
  descId?: string;
  closeRef?: RefObject<HTMLButtonElement | null>;
  onDismiss: () => void;
  onCta?: () => void;
  /** When true, omit portal-specific interactive bits used only in live storefront. */
  preview?: boolean;
  /**
   * Force mobile/desktop composition for CMS preview (viewport breakpoints alone
   * cannot shrink a wide admin pane into a phone layout).
   */
  layoutMode?: LayoutMode;
};

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Ended";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

function OfferDiscountBlock({
  offer,
  layoutMode,
}: {
  offer: CampaignOfferSummary;
  layoutMode: LayoutMode;
}) {
  if (offer.kind === "none") return null;

  const figure =
    layoutMode === "mobile"
      ? "text-[3.25rem] leading-[0.9]"
      : layoutMode === "desktop"
        ? "text-[4.75rem] leading-[0.9] lg:text-[5rem]"
        : "text-[3.25rem] leading-[0.9] sm:text-[4.75rem] lg:text-[5rem]";
  const off =
    layoutMode === "mobile"
      ? "mb-1 text-[1.25rem]"
      : layoutMode === "desktop"
        ? "mb-2 text-[1.85rem]"
        : "mb-1 text-[1.25rem] sm:mb-2 sm:text-[1.85rem]";
  const special =
    layoutMode === "mobile"
      ? "text-[1.65rem]"
      : layoutMode === "desktop"
        ? "text-[2.25rem]"
        : "text-[1.65rem] sm:text-[2.25rem]";

  if (offer.kind === "special") {
    return (
      <p
        className={`m-0 font-extrabold tracking-tight text-pb-pink ${special}`}
        aria-label={offer.ariaLabel || "Special offers"}
      >
        Special offers
      </p>
    );
  }

  if (offer.kind === "percent_exact" || offer.kind === "percent_up_to") {
    return (
      <div className="flex flex-col" aria-label={offer.ariaLabel || undefined}>
        {offer.prefix ? (
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-pb-muted sm:text-sm">
            {offer.prefix}
          </span>
        ) : null}
        <p className="m-0 flex flex-wrap items-end gap-x-1.5 leading-none">
          <span
            className={`font-[family-name:var(--font-poppins)] font-extrabold tracking-tight text-pb-pink ${figure}`}
          >
            {offer.percent}
          </span>
          <span
            className={`font-[family-name:var(--font-poppins)] font-extrabold uppercase tracking-tight text-pb-pink ${off}`}
          >
            % OFF
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col" aria-label={offer.ariaLabel || undefined}>
      {offer.prefix ? (
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-pb-muted sm:text-sm">
          {offer.prefix}
        </span>
      ) : null}
      <p className="m-0 flex flex-wrap items-end gap-x-2 leading-none">
        <span className="mb-1 text-lg font-bold text-pb-pink sm:mb-2 sm:text-xl">
          Rs
        </span>
        <span
          className={`font-[family-name:var(--font-poppins)] font-extrabold tracking-tight text-pb-pink ${figure}`}
        >
          {offer.amountPkr?.toLocaleString("en-PK")}
        </span>
        <span
          className={`font-[family-name:var(--font-poppins)] font-extrabold uppercase tracking-tight text-pb-pink ${off}`}
        >
          OFF
        </span>
      </p>
    </div>
  );
}

function DecorativeAccents() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <span className="absolute top-[12%] right-[18%] h-1.5 w-1.5 rounded-full bg-pb-pink/25" />
      <span className="absolute top-[28%] right-[8%] h-1 w-1 rounded-full bg-pb-pink/20" />
      <span className="absolute bottom-[22%] right-[14%] h-2 w-2 rounded-full bg-pb-pink/15" />
      <span className="absolute top-[18%] left-[8%] text-[0.65rem] text-pb-pink/30 sm:left-auto sm:right-[42%]">
        ✦
      </span>
      <span className="absolute bottom-[30%] left-[12%] text-[0.55rem] text-pb-pink/25 sm:left-auto sm:right-[28%]">
        ✦
      </span>
      <span className="absolute top-[55%] right-[6%] text-[0.7rem] text-pb-pink/20">
        ✦
      </span>
    </div>
  );
}

export function PromoPopupPanel({
  campaign,
  offerSummary = null,
  titleId = "pb-promo-title",
  descId = "pb-promo-desc",
  closeRef,
  onDismiss,
  onCta,
  preview = false,
  layoutMode = "auto",
}: Props) {
  const ctaIsInternal = campaign.ctaHref.startsWith("/");
  const hasImage = Boolean(campaign.image);
  const imageFit = campaign.imageFit === "cover" ? "cover" : "contain";
  const endsAt = campaignEndsAtIso(campaign.endsOn);
  const [remaining, setRemaining] = useState<string | null>(null);
  const offer = offerSummary && offerSummary.kind !== "none" ? offerSummary : null;
  const isMobile = layoutMode === "mobile";
  const isDesktop = layoutMode === "desktop";

  useEffect(() => {
    if (!endsAt) {
      setRemaining(null);
      return;
    }
    const end = new Date(endsAt).getTime();
    if (!Number.isFinite(end)) {
      setRemaining(null);
      return;
    }
    function tick() {
      setRemaining(formatRemaining(end - Date.now()));
    }
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const coverStyle =
    imageFit === "cover" && campaign.imageObjectPosition
      ? { objectPosition: campaign.imageObjectPosition }
      : undefined;

  const panelLayout = hasImage
    ? isMobile
      ? "flex flex-col"
      : isDesktop
        ? "grid min-h-[min(440px,70vh)] grid-cols-[42%_58%] items-stretch lg:min-h-[460px]"
        : "flex flex-col sm:grid sm:min-h-[min(440px,70vh)] sm:grid-cols-[42%_58%] sm:items-stretch lg:min-h-[460px]"
    : isDesktop
      ? "min-h-[280px]"
      : "sm:min-h-[280px]";

  const mediaLayout = isMobile
    ? "relative h-[9.75rem] w-full shrink-0 overflow-hidden"
    : isDesktop
      ? "relative h-auto min-h-0 w-full self-stretch overflow-hidden"
      : "relative h-[9.75rem] w-full shrink-0 overflow-hidden sm:h-auto sm:min-h-0 sm:self-stretch";

  const mediaPad =
    imageFit === "contain"
      ? isMobile
        ? "min-h-[7.5rem] p-3"
        : isDesktop
          ? "min-h-0 p-6 lg:p-8"
          : "min-h-[7.5rem] p-3 sm:min-h-0 sm:p-6 lg:p-8"
      : "min-h-full";

  const bodyPad = isMobile
    ? "gap-2.5 px-6 py-5"
    : isDesktop
      ? "justify-center gap-3 px-8 py-8 lg:px-10 lg:py-9"
      : "gap-2.5 px-6 py-5 sm:justify-center sm:gap-3 sm:px-8 sm:py-8 lg:px-10 lg:py-9";

  const titleSize = isMobile
    ? "pr-12 text-[1.375rem] leading-snug"
    : isDesktop
      ? "pr-14 text-[1.75rem] leading-tight"
      : "pr-12 text-[1.375rem] leading-snug sm:pr-14 sm:text-[1.75rem] sm:leading-tight";

  return (
    <div
      className={`pb-promo-panel relative flex min-h-0 max-h-full overflow-hidden bg-white ${panelLayout} ${
        preview
          ? "is-preview rounded-2xl border border-pb-border shadow-[var(--pb-shadow-card)]"
          : ""
      }`}
      data-layout={layoutMode}
    >
      <DecorativeAccents />

      <button
        ref={closeRef}
        type="button"
        className={`pb-promo-close absolute z-[5] inline-flex h-11 w-11 items-center justify-center rounded-full border border-pb-border/80 bg-white/95 text-[1.4rem] leading-none text-pb-charcoal shadow-[var(--pb-shadow-btn)] ${
          isMobile ? "top-3 right-3" : isDesktop ? "top-4 right-4" : "top-3 right-3 sm:top-4 sm:right-4"
        }`}
        aria-label="Close promotional message"
        onClick={onDismiss}
      >
        <span aria-hidden="true">×</span>
      </button>

      {hasImage ? (
        <div
          className={`pb-promo-media ${mediaLayout} ${
            imageFit === "contain" ? "bg-pb-blush/80" : "bg-pb-blush"
          }`}
        >
          {imageFit === "contain" ? (
            <div
              className={`pointer-events-none absolute bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.85)_0%,rgba(255,244,248,0.35)_55%,transparent_72%)] ${
                isMobile ? "inset-[4%]" : "inset-[6%] sm:inset-[8%]"
              }`}
              aria-hidden="true"
            />
          ) : null}
          <div className={`relative z-[1] h-full w-full ${mediaPad}`}>
            <div className="relative h-full w-full">
              <Image
                src={campaign.image}
                alt={campaign.imageAlt || campaign.title || "Campaign"}
                fill
                className={
                  imageFit === "contain" ? "object-contain" : "object-cover"
                }
                style={coverStyle}
                sizes="(max-width: 640px) 100vw, 420px"
                priority={!preview}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div
        className={`pb-promo-body relative z-[1] flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain ${bodyPad}`}
      >
        {campaign.offerBadge ? (
          <p className="pb-promo-badge m-0 w-fit rounded-full bg-pb-blush px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-pb-pink">
            {campaign.offerBadge}
          </p>
        ) : null}

        {offer ? (
          <OfferDiscountBlock offer={offer} layoutMode={layoutMode} />
        ) : null}

        <h2
          id={titleId}
          className={`pb-promo-title m-0 font-bold text-pb-charcoal ${titleSize}`}
        >
          {campaign.title || "Pink Baby"}
        </h2>

        {campaign.message ? (
          <p
            id={descId}
            className="pb-promo-message m-0 max-w-md whitespace-pre-line text-base leading-relaxed text-pb-muted"
          >
            {campaign.message}
          </p>
        ) : (
          <p id={descId} className="sr-only">
            Promotional offer
          </p>
        )}

        {remaining ? (
          <p
            className="pb-promo-countdown m-0 text-sm font-semibold text-pb-charcoal"
            aria-live="polite"
          >
            {remaining}
          </p>
        ) : null}

        <div
          className={`pb-promo-actions flex flex-col gap-2 ${
            isMobile ? "mt-1" : isDesktop ? "mt-2" : "mt-1 sm:mt-2"
          }`}
        >
          {ctaIsInternal ? (
            <Link
              href={campaign.ctaHref}
              className="pb-btn pb-btn-primary pb-promo-cta h-12 min-h-12 w-full justify-center text-base shadow-[var(--pb-shadow-btn)]"
              onClick={onCta}
            >
              {campaign.ctaLabel}
              <span aria-hidden="true" className="ml-1">
                →
              </span>
            </Link>
          ) : (
            <a
              href={campaign.ctaHref}
              className="pb-btn pb-btn-primary pb-promo-cta h-12 min-h-12 w-full justify-center text-base shadow-[var(--pb-shadow-btn)]"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCta}
            >
              {campaign.ctaLabel}
              <span aria-hidden="true" className="ml-1">
                →
              </span>
            </a>
          )}
          <button
            type="button"
            className="pb-promo-dismiss min-h-11 border-0 bg-transparent text-sm font-semibold text-pb-muted hover:text-pb-pink"
            onClick={onDismiss}
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
