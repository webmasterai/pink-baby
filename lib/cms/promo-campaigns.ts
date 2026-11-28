import {
  getEditablePayload,
  getPublishedPayload,
} from "@/lib/cms/documents";
import {
  normalizePromoCampaignsPayload,
  selectActivePromoCampaign,
} from "@/lib/cms/promo-campaigns-shared";
import type { PromoCampaign, PromoCampaignsPayload } from "@/lib/cms/types";
import { storeTodayDateString } from "@/lib/store-time";

export * from "@/lib/cms/promo-campaigns-shared";

export function getPromoCampaignsPayload(opts?: {
  preview?: boolean;
}): PromoCampaignsPayload {
  try {
    const raw = opts?.preview
      ? getEditablePayload<unknown>("promo_campaigns")
      : getPublishedPayload<unknown>("promo_campaigns");
    return normalizePromoCampaignsPayload(raw);
  } catch {
    return { campaigns: [] };
  }
}

export function getActivePromoCampaign(opts?: {
  preview?: boolean;
  preferId?: string | null;
  today?: string;
}): PromoCampaign | null {
  const payload = getPromoCampaignsPayload({ preview: opts?.preview });
  return selectActivePromoCampaign(
    payload.campaigns,
    opts?.today ?? storeTodayDateString(),
    { preferId: opts?.preferId },
  );
}
