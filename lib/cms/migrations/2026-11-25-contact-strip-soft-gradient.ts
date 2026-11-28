import { getDocument, saveDraft, publishDocument } from "@/lib/cms/documents";
import {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  LEGACY_HEADER_CHROME_BACKGROUNDS,
  normalizeHeaderChromeBackground,
} from "@/lib/cms/header-chrome";
import type { ContentMigration } from "@/lib/cms/migrations/types";
import type { HeaderCmsPayload } from "@/lib/cms/types";

/**
 * Publish the soft contact-strip gradient (#E5F4FC → #FCEAF2).
 * Replaces empty, legacy, or solid-only chromeBackground values.
 */
export const contactStripSoftGradientMigration: ContentMigration = {
  id: "2026-11-25-contact-strip-soft-gradient",
  description:
    "Set contact-strip chromeBackground to the soft blue–blush gradient.",
  up(ctx) {
    const doc = getDocument("header");
    if (!doc?.published && !doc?.draft) return;

    const base = structuredClone(
      (doc.draft ?? doc.published) as HeaderCmsPayload,
    );
    const current = String(base.chromeBackground || "")
      .trim()
      .replace(/\s+/g, " ");
    const target = DEFAULT_HEADER_CHROME_BACKGROUND.replace(/\s+/g, " ");
    if (current === target) return;

    const isLegacy = LEGACY_HEADER_CHROME_BACKGROUNDS.some(
      (legacy) => legacy.replace(/\s+/g, " ") === current,
    );
    const normalized = normalizeHeaderChromeBackground(current);
    if (current && !isLegacy && normalized === current) return;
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
