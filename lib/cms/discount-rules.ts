import {
  getEditablePayload,
  getPublishedPayload,
} from "@/lib/cms/documents";
import { normalizeDiscountRulesPayload } from "@/lib/cms/discount-rules-shared";
import type { DiscountRulesPayload } from "@/lib/cms/types";

export * from "@/lib/cms/discount-rules-shared";

export function getDiscountRulesPayload(opts?: {
  preview?: boolean;
}): DiscountRulesPayload {
  try {
    const raw = opts?.preview
      ? getEditablePayload<unknown>("discount_rules")
      : getPublishedPayload<unknown>("discount_rules");
    return normalizeDiscountRulesPayload(raw);
  } catch {
    return { rules: [] };
  }
}
