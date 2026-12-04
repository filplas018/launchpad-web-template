import { describe, expect, it } from "vitest";

import { isValidSlug } from "./slug";

describe("isValidSlug", () => {
  it.each([
    ["prvni-clanek-2026", true],
    ["a", true],
    ["Velka-Pismena", false],
    ["dvojita--pomlcka", false],
    ["-zacatek", false],
    ["mezera v nazvu", false],
    ["a".repeat(201), false],
  ])("%s → %s", (slug, expected) => {
    expect(isValidSlug(slug)).toBe(expected);
  });
});
