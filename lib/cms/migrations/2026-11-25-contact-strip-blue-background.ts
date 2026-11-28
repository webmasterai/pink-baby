import { getDocument, saveDraft, publishDocument } from "@/lib/cms/documents";
import {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  LEGACY_HEADER_CHROME_BACKGROUND,
} from "@/lib/cms/header-chrome";
import type { ContentMigration } from "@/lib/cms/migrations/types";
import type { HeaderCmsPayload } from "@/lib/cms/types";

/**
 * Point chromeBackground at the contact strip blue multishade default.
 * Updates empty values and the previous pastel header default only.
 */
export const contactStripBlueBackgroundMigration: ContentMigration = {
  id: "2026-11-25-contact-strip-blue-background",
  description:
    "Set header chromeBackground to the blue contact-strip gradient (replace empty/pastel).",
  up(ctx) {
    const doc = getDocument("header");
    if (!doc?.published && !doc?.draft) return;

    const base = structuredClone(
      (doc.draft ?? doc.published) as HeaderCmsPayload,
    );
    const current = String(base.chromeBackground || "").trim();
    const shouldReplace =
      !current || current === LEGACY_HEADER_CHROME_BACKGROUND;
    if (!shouldReplace) return;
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
