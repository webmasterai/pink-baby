import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryListingHeading,
  formatListingCount,
  saleListingHeading,
  searchListingHeading,
} from "../lib/listing-heading.ts";

describe("listing headings", () => {
  it("maps known root categories", () => {
    assert.equal(categoryListingHeading("pacifiers", "Pacifiers"), "Shop Pacifiers");
    assert.equal(
      categoryListingHeading("accessories", "Accessories"),
      "Shop Baby Accessories",
    );
    assert.equal(
      categoryListingHeading("feeding-bottles", "Feeding Bottles"),
      "Shop Feeding Bottles",
    );
  });

  it("falls back to Shop {name} for other categories", () => {
    assert.equal(
      categoryListingHeading("wide-neck-bottles", "Wide Neck Bottles"),
      "Shop Wide Neck Bottles",
    );
  });

  it("uses sale and search copy", () => {
    assert.equal(saleListingHeading(), "Explore Our Latest Finds");
    assert.equal(searchListingHeading(""), "Shop All Products");
    assert.equal(searchListingHeading("bottle"), "Search Results");
  });

  it("formats counts", () => {
    assert.equal(formatListingCount(0), "0 products");
    assert.equal(formatListingCount(1), "1 product");
    assert.equal(formatListingCount(15), "15 products");
  });
});
