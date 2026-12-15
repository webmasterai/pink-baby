import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertBodySize,
  checkoutSchema,
  contactSchema,
  isValidPhone,
  newsletterSchema,
  sanitizeText,
} from "../lib/validation";

describe("newsletterSchema", () => {
  it("accepts a valid email", () => {
    const result = newsletterSchema.safeParse({ email: "Parent@Example.com" });
    assert.equal(result.success, true);
    if (result.success) assert.equal(result.data.email, "parent@example.com");
  });

  it("rejects invalid email", () => {
    const result = newsletterSchema.safeParse({ email: "not-an-email" });
    assert.equal(result.success, false);
  });
});

describe("contactSchema", () => {
  it("accepts a complete message", () => {
    const result = contactSchema.safeParse({
      name: "Aisha Khan",
      email: "aisha@example.com",
      message: "I would like help choosing a feeding bottle.",
    });
    assert.equal(result.success, true);
  });

  it("rejects short messages", () => {
    const result = contactSchema.safeParse({
      name: "Aisha",
      email: "aisha@example.com",
      message: "Hi",
    });
    assert.equal(result.success, false);
  });
});

describe("sanitizeText / body size", () => {
  it("strips control characters", () => {
    assert.equal(sanitizeText("Hello\u0000 there"), "Hello there");
  });

  it("throws when body is too large", () => {
    assert.throws(() => assertBodySize("x".repeat(20), 10));
  });
});

describe("checkoutSchema phone & terms validation", () => {
  const baseCheckout = {
    fullName: "Test Buyer",
    email: "buyer@example.com",
    phone: "+92 300 1234567",
    line1: "House 1, Street 2",
    city: "Lahore",
    province: "Punjab",
    paymentMethod: "cod" as const,
    acceptedTerms: true,
    idempotencyKey: "12345678-1234-1234-1234-123456789012",
    items: [{ productId: "prod-1", quantity: 1 }],
  };

  it("accepts valid checkout with phone, acceptedTerms, and no buyerBabyAge", () => {
    const result = checkoutSchema.safeParse(baseCheckout);
    assert.equal(result.success, true);
  });

  it("rejects missing or invalid phone numbers", () => {
    assert.equal(isValidPhone("abc1234567"), false);
    assert.equal(isValidPhone("12345"), false);
    assert.equal(isValidPhone("+92 300 1234567"), true);

    const missing = checkoutSchema.safeParse({ ...baseCheckout, phone: "" });
    assert.equal(missing.success, false);

    const letters = checkoutSchema.safeParse({ ...baseCheckout, phone: "not-a-phone" });
    assert.equal(letters.success, false);

    const tooShort = checkoutSchema.safeParse({ ...baseCheckout, phone: "0300123" });
    assert.equal(tooShort.success, false);
  });

  it("rejects checkout when terms and conditions are not accepted", () => {
    const unchecked = checkoutSchema.safeParse({
      ...baseCheckout,
      acceptedTerms: false,
    });
    assert.equal(unchecked.success, false);

    const { acceptedTerms: _omit, ...withoutTerms } = baseCheckout;
    void _omit;
    const omitted = checkoutSchema.safeParse(withoutTerms);
    assert.equal(omitted.success, false);
  });
});
