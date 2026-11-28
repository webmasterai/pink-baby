import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { submitProductReview } from "../components/product/ProductReviews.tsx";

const payload = {
  productId: "wc-test",
  authorName: "Test Parent",
  rating: 5,
  body: "A helpful review with enough characters.",
};

describe("submitProductReview", () => {
  it("returns success message on ok API response (mocked)", async () => {
    const result = await submitProductReview(payload, async () =>
      new Response(
        JSON.stringify({
          ok: true,
          message: "Thanks — your review was submitted for moderation.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.match(result.message, /moderation/i);
    }
  });

  it("returns API error and does not treat failure as success (mocked)", async () => {
    const result = await submitProductReview(payload, async () =>
      new Response(JSON.stringify({ error: "Could not submit review." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.error, /Could not submit/i);
    }
  });

  it("returns network error when the request throws (mocked)", async () => {
    const result = await submitProductReview(payload, async () => {
      throw new TypeError("Failed to fetch");
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.error, /Network error/i);
    }
  });
});
