import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categories } from "../content/categories.ts";
import { isSaleNavHref } from "../lib/nav-sale.ts";
import type { NavCmsPayload } from "../lib/cms/types.ts";

/**
 * Mirrors Header.fromCmsNav fallback: empty CMS nav → categories.
 * Kept as a pure unit so we don't mount React in node:test.
 */
function fromCmsNav(nav: NavCmsPayload | null | undefined) {
  const items = (nav?.items || []).filter((item) => item.visible !== false);
  if (!items.length) {
    return categories.map((c) => ({
      id: c.slug,
      name: c.name,
      href: c.href,
    }));
  }
  return items.map((item) => ({
    id: item.id,
    name: item.label,
    href: item.href,
  }));
}

describe("header nav CMS fallback", () => {
  it("falls back to categories when CMS nav empty", () => {
    const links = fromCmsNav({ items: [] });
    assert.ok(links.length > 0);
    assert.equal(links[0].name, categories[0].name);
  });

  it("uses published visible CMS items", () => {
    const links = fromCmsNav({
      items: [
        {
          id: "n1",
          label: "Custom Shop",
          href: "/category/custom",
          visible: true,
        },
        {
          id: "n2",
          label: "Hidden",
          href: "/hidden",
          visible: false,
        },
      ],
    });
    assert.equal(links.length, 1);
    assert.equal(links[0].name, "Custom Shop");
  });
});

describe("sale nav dedupe", () => {
  it("recognizes CMS Sale href so an extra Sale link is not needed", () => {
    assert.equal(isSaleNavHref("/sale"), true);
    assert.equal(isSaleNavHref("/sale/", "/sale"), true);
    assert.equal(isSaleNavHref("/Sale"), true);
    assert.equal(isSaleNavHref("/category/teats"), false);
    const links = fromCmsNav({
      items: [
        { id: "a", label: "Teats", href: "/category/teats", visible: true },
        { id: "s", label: "Sale", href: "/sale", visible: true },
      ],
    });
    const sale = links.find((l) => isSaleNavHref(l.href));
    assert.ok(sale);
    assert.equal(sale?.name, "Sale");
  });
});
