import { ensureDocument, getDocument, saveDraft, publishDocument } from "@/lib/cms/documents";
import { DEFAULT_HEADER_CHROME_BACKGROUND } from "@/lib/cms/header-chrome";
import type { ContentMigration } from "@/lib/cms/migrations/types";
import type { HeaderCmsPayload } from "@/lib/cms/types";

/**
 * Persist the soft multishade header chrome background when missing.
 * Does not overwrite an editor-set chromeBackground value.
 */
export const headerChromeBackgroundMigration: ContentMigration = {
  id: "2026-11-25-header-chrome-background",
  description:
    "Add default soft multishade chromeBackground to the header CMS document when unset.",
  up(ctx) {
    const doc = getDocument("header");
    if (!doc?.published && !doc?.draft) {
      if (!ctx.dryRun) {
        ensureDocument("header", "Header & announcement", {
          announcement: "",
          announcementVisible: true,
          showSearch: true,
          showWishlist: true,
          showAccount: true,
          chromeBackground: DEFAULT_HEADER_CHROME_BACKGROUND,
        } satisfies HeaderCmsPayload);
      }
      return;
    }

    const base = structuredClone(
      (doc.draft ?? doc.published) as HeaderCmsPayload,
    );
    const current = String(base.chromeBackground || "").trim();
    if (current) return;

    if (ctx.dryRun) return;

    const next: HeaderCmsPayload = {
      ...base,
      chromeBackground: DEFAULT_HEADER_CHROME_BACKGROUND,
    };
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
  },
};
