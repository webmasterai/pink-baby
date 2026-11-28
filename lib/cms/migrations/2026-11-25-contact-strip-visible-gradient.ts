import { getDocument, saveDraft, publishDocument } from "@/lib/cms/documents";
import {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  LEGACY_HEADER_CHROME_BACKGROUNDS,
  normalizeHeaderChromeBackground,
} from "@/lib/cms/header-chrome";
import type { ContentMigration } from "@/lib/cms/migrations/types";
import type { HeaderCmsPayload } from "@/lib/cms/types";

/**
 * Publish the visible blue→purple→pink contact-strip gradient.
 * Replaces empty, legacy, or solid-only chromeBackground values.
 */
export const contactStripVisibleGradientMigration: ContentMigration = {
  id: "2026-11-25-contact-strip-visible-gradient",
  description:
    "Set contact-strip chromeBackground to the visible multi-stop gradient.",
  up(ctx) {
    const doc = getDocument("header");
    if (!doc?.published && !doc?.draft) return;

    const base = structuredClone(
      (doc.draft ?? doc.published) as HeaderCmsPayload,
    );
    const current = String(base.chromeBackground || "").trim().replace(/\s+/g, " ");
    const normalized = normalizeHeaderChromeBackground(current);
    const isLegacy = LEGACY_HEADER_CHROME_BACKGROUNDS.some(
      (legacy) => legacy.replace(/\s+/g, " ") === current,
    );
    const alreadyTarget =
      current.replace(/\s+/g, " ") ===
      DEFAULT_HEADER_CHROME_BACKGROUND.replace(/\s+/g, " ");

    if (alreadyTarget) return;
    // Only rewrite when empty/legacy/solid (normalize would change it).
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
