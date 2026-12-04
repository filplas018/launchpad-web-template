import { describe, expect, it } from "vitest";

import { emailHref, phoneHref } from "./contact";

describe("phoneHref", () => {
  it.each([
    ["+420 123 456 789", "tel:+420123456789"],
    ["123-456-789", "tel:123456789"],
    ["(+420) 123 456 789", "tel:+420123456789"],
  ])("%s → %s", (phone, expected) => {
    expect(phoneHref(phone)).toBe(expected);
  });
});

describe("emailHref", () => {
  it("ořízne mezery kolem e-mailu z CMS", () => {
    expect(emailHref("  info@example.cz ")).toBe("mailto:info@example.cz");
  });
});
