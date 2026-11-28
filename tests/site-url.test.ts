import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFacebookShareHref,
  buildPublicProductUrl,
  buildWhatsAppShareHref,
  getPublicSiteOrigin,
} from "../lib/site-url.ts";

describe("public product share URLs", () => {
  it("builds a clean product path without query or tracking params", () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://pinkbaby.pk/";
    try {
      assert.equal(getPublicSiteOrigin(), "https://pinkbaby.pk");
      assert.equal(
        buildPublicProductUrl("a-01"),
        "https://pinkbaby.pk/product/a-01",
      );
      assert.equal(
        buildPublicProductUrl("  wide-neck-slow-flow-nipple-pk2-s-a-01  "),
        "https://pinkbaby.pk/product/wide-neck-slow-flow-nipple-pk2-s-a-01",
      );
      // Slug only — callers must not pass filters/age/session into this helper
      assert.equal(
        buildPublicProductUrl("a-01").includes("?"),
        false,
      );
      assert.equal(
        buildPublicProductUrl("a-01").includes("age"),
        false,
      );
    } finally {
      if (prev == null) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prev;
    }
  });

  it("encodes WhatsApp and Facebook share parameters", () => {
    const url = "https://pinkbaby.pk/product/a-01";
    const title = "A-01 SLOW FLOW & TEAT";
    const wa = buildWhatsAppShareHref({ title, url });
    assert.match(wa, /^https:\/\/wa\.me\/\?text=/);
    assert.equal(wa.includes(encodeURIComponent(title)), true);
    assert.equal(wa.includes(encodeURIComponent(url)), true);

    const fb = buildFacebookShareHref(url);
    assert.equal(
      fb,
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    );
  });

  it("always returns an absolute URL without reading window", () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    try {
      assert.equal(getPublicSiteOrigin(), "http://localhost:3000");
      assert.equal(
        buildPublicProductUrl("a-01"),
        "http://localhost:3000/product/a-01",
      );
      assert.equal(buildPublicProductUrl("a-01").startsWith("http"), true);
      assert.equal(buildPublicProductUrl("a-01").includes("?"), false);
    } finally {
      if (prev == null) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prev;
    }
  });
});
