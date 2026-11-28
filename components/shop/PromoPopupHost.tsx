"use client";

import { useEffect, useMemo, useState } from "react";
import { PromoPopup } from "@/components/shop/PromoPopup";
import {
  isCampaignActiveOnDate,
  selectActivePromoCampaign,
} from "@/lib/cms/promo-campaigns-shared";
import type { CampaignOfferSummary } from "@/lib/cms/promo-offer-summary";
import type { PromoCampaign } from "@/lib/cms/types";

type Props = {
  campaigns: PromoCampaign[];
  /** Server-computed offer summaries keyed by campaign id. */
  offerByCampaignId?: Record<string, CampaignOfferSummary>;
  /** Staff CMS preview — allows preferring a draft campaign via ?promoPreview= */
  preview?: boolean;
  /** Server-computed store "today" YYYY-MM-DD so client matches SSR window. */
  today: string;
};

export function PromoPopupHost({
  campaigns,
  offerByCampaignId = {},
  preview = false,
  today,
}: Props) {
  // Read from window after mount — avoids useSearchParams Suspense stalls that
  // previously left the popup permanently unmounted in some clients.
  const [promoPreviewId, setPromoPreviewId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const id = new URLSearchParams(window.location.search)
        .get("promoPreview")
        ?.trim();
      setPromoPreviewId(id || null);
    } catch {
      setPromoPreviewId(null);
    }
  }, []);

  const preferId = preview ? promoPreviewId : null;

  const campaign = useMemo(() => {
    const selected = selectActivePromoCampaign(campaigns, today, { preferId });
    if (selected) return selected;
    if (!promoPreviewId) return null;
    const forced = campaigns.find((c) => c.id === promoPreviewId) || null;
    if (!forced) return null;
    return isCampaignActiveOnDate(forced, today) ? forced : null;
  }, [campaigns, today, preferId, promoPreviewId]);

  const offerSummary = campaign
    ? offerByCampaignId[campaign.id] ?? null
    : null;

  const forcePreview = Boolean(
    promoPreviewId && campaign && promoPreviewId === campaign.id,
  );

  return (
    <PromoPopup
      campaign={campaign}
      offerSummary={offerSummary}
      forcePreview={forcePreview}
    />
  );
}
