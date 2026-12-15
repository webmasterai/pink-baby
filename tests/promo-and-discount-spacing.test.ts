import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  createEmptyPromoCampaign,
  normalizePromoCampaignsPayload,
} from "../lib/cms/promo-campaigns-shared.ts";
import { normalizeDiscountRulesPayload } from "../lib/cms/discount-rules-shared.ts";

describe("CMS promo & discount-rule text spacing", () => {
  it("preserves spaces, punctuation, percentages, and line breaks during keystroke-by-keystroke promo editing", () => {
    const base = createEmptyPromoCampaign("promo_test_spacing");
    const targetTitle = "New Year Sale";
    const targetMessage = "Enjoy flat 40% off on selected products.\nLimited time!";

    let current = { ...base, title: "", message: "" };
    for (const ch of targetTitle) {
      const nextRaw = { campaigns: [{ ...current, title: current.title + ch }] };
      const normalized = normalizePromoCampaignsPayload(nextRaw, {
        preserveInput: true,
      });
      current = normalized.campaigns[0]!;
    }
    assert.equal(current.title, targetTitle);

    for (const ch of targetMessage) {
      const nextRaw = {
        campaigns: [{ ...current, message: current.message + ch }],
      };
      const normalized = normalizePromoCampaignsPayload(nextRaw, {
        preserveInput: true,
      });
      current = normalized.campaigns[0]!;
    }
    assert.equal(current.message, targetMessage);
  });

  it("preserves spaces and percentages during keystroke-by-keystroke discount-rule editing", () => {
    const targetName = "New Year 40% Rule";
    const targetDeal = "Flat 40% off";

    let rule = {
      id: "dr_test_spacing",
      internalName: "",
      dealLabel: "",
      type: "percent" as const,
      value: 40,
      enabled: false,
      startsOn: null,
      endsOn: null,
      assignments: [],
    };

    for (const ch of targetName) {
      const nextRaw = { rules: [{ ...rule, internalName: rule.internalName + ch }] };
      const normalized = normalizeDiscountRulesPayload(nextRaw, {
        preserveInput: true,
      });
      rule = { ...rule, ...normalized.rules[0]! };
    }
    assert.equal(rule.internalName, targetName);

    for (const ch of targetDeal) {
      const nextRaw = { rules: [{ ...rule, dealLabel: rule.dealLabel + ch }] };
      const normalized = normalizeDiscountRulesPayload(nextRaw, {
        preserveInput: true,
      });
      rule = { ...rule, ...normalized.rules[0]! };
    }
    assert.equal(rule.dealLabel, targetDeal);
  });

  it("persists and reloads spaced promo & discount-rule text in isolated SQLite storage", async () => {
    const prevDataDir = process.env.DATA_DIR;
    const tmpDir = mkdtempSync(join(tmpdir(), "pb-spacing-"));
    process.env.DATA_DIR = tmpDir;
    const resetDb = () => {
      const g = globalThis as { __pbDb?: { close?: () => void } };
      try {
        g.__pbDb?.close?.();
      } catch {
        // ignore
      }
      delete g.__pbDb;
    };
    try {
      resetDb();
      const { getDocument, getEditablePayload, saveDraft } = await import(
        "../lib/cms/documents.ts"
      );
      const { ensureCmsSeeded } = await import("../lib/cms/seed.ts");
      ensureCmsSeeded();

      const promoDoc = getDocument("promo_campaigns")!;
      saveDraft({
        docKey: "promo_campaigns",
        payload: {
          campaigns: [
            {
              ...createEmptyPromoCampaign("promo_iso_test"),
              title: "New Year Sale",
              message: "Enjoy flat 40% off on selected products.",
              enabled: false,
            },
          ],
        },
        conflictToken: promoDoc.conflictToken,
        actorId: "test",
      });
      const reloadedPromo = normalizePromoCampaignsPayload(
        getEditablePayload("promo_campaigns"),
      );
      assert.equal(reloadedPromo.campaigns[0]?.title, "New Year Sale");
      assert.equal(
        reloadedPromo.campaigns[0]?.message,
        "Enjoy flat 40% off on selected products.",
      );

      const rulesDoc = getDocument("discount_rules")!;
      saveDraft({
        docKey: "discount_rules",
        payload: {
          rules: [
            {
              id: "dr_iso_test",
              internalName: "New Year 40% Rule",
              badgeLabel: "40% OFF",
              dealLabel: "New Year Deal",
              type: "percent",
              value: 40,
              enabled: false,
              startsOn: null,
              endsOn: null,
              assignments: [],
            },
          ],
        },
        conflictToken: rulesDoc.conflictToken,
        actorId: "test",
      });
      const reloadedRules = normalizeDiscountRulesPayload(
        getEditablePayload("discount_rules"),
      );
      assert.equal(reloadedRules.rules[0]?.internalName, "New Year 40% Rule");
      assert.equal(reloadedRules.rules[0]?.dealLabel, "New Year Deal");
    } finally {
      resetDb();
      if (prevDataDir === undefined) delete process.env.DATA_DIR;
      else process.env.DATA_DIR = prevDataDir;
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
