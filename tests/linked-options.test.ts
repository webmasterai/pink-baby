import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mergeColourLinkedGroup,
  normalizeColourVariationsEnabled,
  normalizeHexColour,
  normalizeLinkedOptionGroups,
  productHasLinkedOptions,
  productShowsColourVariations,
  visibleColourOptions,
} from "../lib/commerce/linked-options.ts";

describe("linkedOptionGroups", () => {
  it("keeps capacity groups with 2+ sibling slugs", () => {
    const groups = normalizeLinkedOptionGroups([
      {
        axis: "capacity",
        label: "Capacity",
        options: [
          { label: "60 ml", slug: "pp-standard-neck-bottle-sn-101" },
          { label: "150 ml", slug: "pp-standard-neck-bottle-sn-102" },
          { label: "240 ml", slug: "pp-standard-neck-bottle-sn-103" },
        ],
      },
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0]!.axis, "capacity");
    assert.equal(groups[0]!.options.length, 3);
    assert.equal(productHasLinkedOptions(groups), true);
  });

  it("drops single-option or invalid axes for capacity/flow", () => {
    const groups = normalizeLinkedOptionGroups([
      { axis: "size", label: "Size", options: [{ label: "S", slug: "a" }, { label: "M", slug: "b" }] },
      { axis: "capacity", label: "Capacity", options: [{ label: "60 ml", slug: "only" }] },
    ]);
    assert.deepEqual(groups, []);
  });

  it("keeps colour drafts with a single option and colour metadata", () => {
    const groups = normalizeLinkedOptionGroups([
      {
        axis: "colour",
        label: "Colour",
        options: [
          {
            id: "co_pink",
            label: "Soft pink",
            slug: "bottle-pink",
            hex: "#f4a7b9",
            image: "/media/pink.webp",
            imageAlt: "Pink bottle",
            gallery: [{ src: "/media/pink-2.webp", alt: "Alt" }],
            enabled: true,
          },
        ],
      },
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0]!.options.length, 1);
    const opt = groups[0]!.options[0]!;
    assert.equal(opt.id, "co_pink");
    assert.equal(opt.hex, "#f4a7b9");
    assert.equal(opt.image, "/media/pink.webp");
    assert.equal(opt.gallery?.length, 1);
    assert.equal(opt.enabled, true);
  });

  it("strips colour extras from capacity options", () => {
    const groups = normalizeLinkedOptionGroups([
      {
        axis: "capacity",
        label: "Capacity",
        options: [
          { label: "60 ml", slug: "a", hex: "#fff", image: "/x.jpg" },
          { label: "150 ml", slug: "b", hex: "#000" },
        ],
      },
    ]);
    assert.equal(groups[0]!.options[0]!.hex, undefined);
    assert.equal(groups[0]!.options[0]!.image, undefined);
  });
});

describe("colour variations gate", () => {
  it("defaults colourVariationsEnabled to false", () => {
    assert.equal(normalizeColourVariationsEnabled(undefined), false);
    assert.equal(normalizeColourVariationsEnabled(null), false);
    assert.equal(normalizeColourVariationsEnabled(false), false);
    assert.equal(normalizeColourVariationsEnabled(true), true);
  });

  it("hides storefront colour until enabled with 2+ visible options", () => {
    const groups = normalizeLinkedOptionGroups([
      {
        axis: "colour",
        label: "Colour",
        options: [
          { id: "co_a", label: "Pink", slug: "pink", enabled: true },
          { id: "co_b", label: "Blue", slug: "blue", enabled: true },
        ],
      },
    ]);
    assert.equal(
      productShowsColourVariations({
        colourVariationsEnabled: false,
        linkedOptionGroups: groups,
      }),
      false,
    );
    assert.equal(
      productShowsColourVariations({
        colourVariationsEnabled: true,
        linkedOptionGroups: groups,
      }),
      true,
    );
  });

  it("ignores disabled colour rows for storefront visibility", () => {
    const groups = normalizeLinkedOptionGroups([
      {
        axis: "colour",
        label: "Colour",
        options: [
          { id: "co_a", label: "Pink", slug: "pink", enabled: true },
          { id: "co_b", label: "Blue", slug: "blue", enabled: false },
        ],
      },
    ]);
    assert.equal(visibleColourOptions(groups[0]).length, 1);
    assert.equal(
      productShowsColourVariations({
        colourVariationsEnabled: true,
        linkedOptionGroups: groups,
      }),
      false,
    );
  });

  it("merges colour group without dropping capacity/flow", () => {
    const existing = normalizeLinkedOptionGroups([
      {
        axis: "capacity",
        label: "Capacity",
        options: [
          { label: "60 ml", slug: "cap-60" },
          { label: "150 ml", slug: "cap-150" },
        ],
      },
      {
        axis: "flow",
        label: "Flow",
        options: [
          { label: "Slow", slug: "flow-slow" },
          { label: "Fast", slug: "flow-fast" },
        ],
      },
    ]);
    const merged = mergeColourLinkedGroup(existing, {
      label: "Colour",
      options: [
        { id: "co_1", label: "Pink", slug: "pink", enabled: true },
        { id: "co_2", label: "Blue", slug: "blue", enabled: true },
      ],
    });
    assert.equal(merged.find((g) => g.axis === "capacity")?.options.length, 2);
    assert.equal(merged.find((g) => g.axis === "flow")?.options.length, 2);
    assert.equal(merged.find((g) => g.axis === "colour")?.options.length, 2);

    const cleared = mergeColourLinkedGroup(merged, null);
    assert.equal(cleared.find((g) => g.axis === "colour"), undefined);
    assert.equal(cleared.find((g) => g.axis === "capacity")?.options.length, 2);
  });

  it("normalizes hex colours", () => {
    assert.equal(normalizeHexColour("#F4A"), "#f4a");
    assert.equal(normalizeHexColour("f4a7b9"), "#f4a7b9");
    assert.equal(normalizeHexColour("not-a-colour"), null);
    assert.equal(normalizeHexColour(""), null);
  });
});
