import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  displaySku,
  parseProductDescription,
  previewDescriptionBlocks,
  resolveCardSummary,
  resolveProductHighlightFacts,
  resolveProductHighlights,
  shouldBoostCardImage,
} from "../lib/product-content.ts";

describe("parseProductDescription", () => {
  it("extracts specs and headings from wall text", () => {
    const raw =
      "Further Details Quantity : 1 GLASS FEEDING BOTTLE Capacity : 240 ml Soft teat. Increased Comfort by Ergonomic Shape The bottle is easy to hold. Easy To Use, Clean and Assemble Wide necks help cleaning.";
    const parsed = parseProductDescription(raw);
    assert.ok(parsed.specs.some((s) => /quantity/i.test(s.label)));
    assert.ok(parsed.specs.some((s) => /capacity/i.test(s.label) && /240/i.test(s.value)));
    assert.ok(parsed.blocks.some((b) => b.type === "heading"));
    assert.ok(parsed.blocks.some((b) => b.type === "paragraph"));
  });

  it("sanitizes entities", () => {
    const parsed = parseProductDescription("Baby&#8217;s bottle &amp; teat");
    assert.match(parsed.plain, /Baby's bottle & teat/);
  });

  it("strips broken img/style/src fragments from catalog HTML", () => {
    const raw =
      'Air goes into baby\'s tummy into the bottle while your baby feeds. <img style="width:125px ! important margin-top:26px " src="';
    const parsed = parseProductDescription(raw);
    const joined = [parsed.plain, ...parsed.blocks.map((b) =>
      b.type === "list" ? b.items.join(" ") : b.text,
    )].join(" ");
    assert.equal(/img\s+style|margin-top|src\s*=/i.test(joined), false);
    assert.match(joined, /while your baby feeds/i);
  });
});

describe("previewDescriptionBlocks", () => {
  it("keeps short copy fully visible", () => {
    const blocks = [{ type: "paragraph" as const, text: "Short blurb." }];
    const result = previewDescriptionBlocks(blocks);
    assert.equal(result.needsMore, false);
    assert.equal(result.preview.length, 1);
  });

  it("previews long copy without inventing content", () => {
    const long = "A".repeat(200);
    const blocks = [
      { type: "paragraph" as const, text: long },
      { type: "paragraph" as const, text: long },
      { type: "heading" as const, text: "More details" },
      { type: "paragraph" as const, text: long },
    ];
    const result = previewDescriptionBlocks(blocks);
    assert.equal(result.needsMore, true);
    assert.ok(result.preview.length < blocks.length);
    assert.ok(result.preview.every((b) => blocks.includes(b)));
  });
});

describe("resolveProductHighlightFacts", () => {
  it("derives capacity, silicone, and flow from description only", () => {
    assert.deepEqual(
      resolveProductHighlightFacts({
        description:
          "Further Details Quantity : 1 GLASS FEEDING BOTTLE Capacity : 240 ml SOFT SILICONE MEDIUM FLOW TEAT 6M+ Easy To Use",
      }),
      {
        capacity: "240 ml",
        material: "Soft silicone",
        teatFlow: "Medium flow",
      },
    );
  });

  it("handles capacity without a space before ml", () => {
    assert.equal(
      resolveProductHighlightFacts({
        description: "Capacity : 60ml Slow flow, soft silicon nipple 0m+",
      }).capacity,
      "60 ml",
    );
  });

  it("prefers CMS highlights and does not invent values", () => {
    assert.deepEqual(
      resolveProductHighlightFacts({
        description: "Capacity : 120 ml SOFT SILICONE FAST FLOW TEAT 0M+",
        highlights: ["Capacity: 90 ml", "Glass body"],
      }),
      {
        capacity: "90 ml",
        material: null,
        teatFlow: null,
      },
    );
    assert.deepEqual(
      resolveProductHighlightFacts({
        description: "A lovely bottle for feeding.",
      }),
      { capacity: null, material: null, teatFlow: null },
    );
  });
});

describe("resolveProductHighlights", () => {
  it("derives capacity, silicone, and flow from description only", () => {
    const highlights = resolveProductHighlights({
      description:
        "Further Details Quantity : 1 GLASS FEEDING BOTTLE Capacity : 240 ml SOFT SILICONE MEDIUM FLOW TEAT 6M+ Easy To Use",
    });
    assert.deepEqual(highlights, [
      "Capacity: 240 ml",
      "Soft silicone",
      "Medium flow",
    ]);
  });

  it("prefers CMS highlights and does not invent values", () => {
    assert.deepEqual(
      resolveProductHighlights({
        description: "Capacity : 120 ml SOFT SILICONE FAST FLOW TEAT 0M+",
        highlights: ["Capacity: 90 ml", "Glass body"],
      }),
      ["Capacity: 90 ml", "Glass body"],
    );
    assert.deepEqual(
      resolveProductHighlights({ description: "A lovely bottle for feeding." }),
      [],
    );
  });
});

describe("displaySku", () => {
  it("falls back to parenthetical name code", () => {
    assert.equal(displaySku(null, "BOTTLE (SNG-123)"), "SNG-123");
    assert.equal(displaySku("REAL", "BOTTLE (SNG-123)"), "REAL");
  });
});

describe("resolveCardSummary", () => {
  it("replaces Further Details dumps with verified fact summaries", () => {
    const summary = resolveCardSummary({
      description:
        "Further Details Quantity : 1 GLASS FEEDING BOTTLE Capacity : 240 ml SOFT SILICONE MEDIUM FLOW TEAT 6M+",
    });
    assert.equal(summary, "240 ml · Soft silicone · Medium flow");
  });

  it("omits when no clean summary exists", () => {
    assert.equal(
      resolveCardSummary({ description: "Further Details Quantity : 1" }),
      null,
    );
  });

  it("avoids fragmentary catalog leftovers", () => {
    const summary = resolveCardSummary({
      description:
        "Further Details Quantity : 2 PIECES IN 1 PACK Capacity : FLOW SIZE = SMALL 0M+ Slow Flow Nipple SOFT SILICON, 2 SLOW FLOW TEATS BPA Free*",
    });
    assert.equal(summary, "Soft silicone · Slow flow");
    assert.equal(/further details|, 2 slow/i.test(summary || ""), false);
  });

  it("uses a clean short description when present", () => {
    assert.equal(
      resolveCardSummary({
        shortDescription: "Soft silicone pacifier for everyday comfort.",
        description: "Further Details Quantity : 1",
      }),
      "Soft silicone pacifier for everyday comfort.",
    );
  });
});

describe("shouldBoostCardImage", () => {
  it("targets glass bottles only", () => {
    assert.equal(
      shouldBoostCardImage({
        name: "STANDARD NECK GLASS FEEDING BOTTLE (SNG-123)",
        slug: "standered-neck-glass-feeding-bottle-sng-123",
      }),
      true,
    );
    assert.equal(
      shouldBoostCardImage({
        name: "WIDE NECK SLOW FLOW NIPPLE PK2 (S) (A-01)",
        slug: "wide-neck-slow-flow-nipple-pk2-s-a-01",
      }),
      false,
    );
  });
});
