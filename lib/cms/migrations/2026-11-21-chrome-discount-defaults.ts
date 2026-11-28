import { ensureDocument, getDocument, saveDraft, publishDocument } from "@/lib/cms/documents";
import type { ContentMigration } from "@/lib/cms/migrations/types";
import type {
  DiscountRulesPayload,
  FooterCmsPayload,
  HeaderCmsPayload,
} from "@/lib/cms/types";

const HEADER_DEFAULTS: Partial<HeaderCmsPayload> = {
  logoMaxHeightPx: 48,
  chromeBackground:
    "linear-gradient(90deg, #E5F4FC 0%, #F1F5FC 50%, #FCEAF2 100%)",
  searchPlaceholder: "Search by name or SKU",
  accountLabel: "Account",
  wishlistLabel: "Wishlist",
  cartLabel: "",
  saleBadgeLabel: "HOT",
  saleBadgeVisible: true,
  saleHref: "/sale",
};

/**
 * Add missing header/footer/discount_rules keys with UI-matching defaults.
 * Never overwrites customized values; never wipes campaign/rule rows.
 */
export const chromeDiscountDefaultsMigration: ContentMigration = {
  id: "2026-11-21-chrome-discount-defaults",
  description:
    "Fill missing header/footer chrome fields and ensure discount_rules document exists.",
  up(ctx) {
    if (!ctx.dryRun) {
      ensureDocument("discount_rules", "Discount rules", {
        rules: [],
      } satisfies DiscountRulesPayload);
    }

    mergeHeaderDefaults(ctx.dryRun);
    mergeFooterDefaults(ctx.dryRun);
  },
};

function mergeHeaderDefaults(dryRun: boolean) {
  const doc = getDocument("header");
  if (!doc?.published && !doc?.draft) return;
  const base = structuredClone(
    (doc.draft ?? doc.published) as HeaderCmsPayload,
  );
  let changed = false;
  const next: HeaderCmsPayload = { ...base };
  for (const [key, value] of Object.entries(HEADER_DEFAULTS)) {
    const k = key as keyof HeaderCmsPayload;
    if (next[k] === undefined || next[k] === null) {
      (next as Record<string, unknown>)[k] = value;
      changed = true;
    }
  }
  if (!changed || dryRun) return;
  const actor = "migration";
  const saved = saveDraft({
    docKey: "header",
    payload: next,
    conflictToken: doc.conflictToken,
    actorId: actor,
  });
  publishDocument({
    docKey: "header",
    conflictToken: saved.conflictToken,
    actorId: actor,
  });
}

function mergeFooterDefaults(dryRun: boolean) {
  const doc = getDocument("footer");
  if (!doc?.published && !doc?.draft) return;
  const base = structuredClone(
    (doc.draft ?? doc.published) as FooterCmsPayload,
  );
  let changed = false;
  const next: FooterCmsPayload = {
    ...base,
    copyrightText:
      base.copyrightText === undefined ? "" : base.copyrightText,
    columns: (base.columns || []).map((col) => {
      const colVisible = col.visible === undefined ? true : col.visible;
      if (col.visible === undefined) changed = true;
      return {
        ...col,
        visible: colVisible,
        links: (col.links || []).map((link) => {
          if (link.visible === undefined) changed = true;
          return {
            ...link,
            visible: link.visible === undefined ? true : link.visible,
          };
        }),
      };
    }),
  };
  if (base.copyrightText === undefined) changed = true;
  if (!changed || dryRun) return;
  const actor = "migration";
  const saved = saveDraft({
    docKey: "footer",
    payload: next,
    conflictToken: doc.conflictToken,
    actorId: actor,
  });
  publishDocument({
    docKey: "footer",
    conflictToken: saved.conflictToken,
    actorId: actor,
  });
}
