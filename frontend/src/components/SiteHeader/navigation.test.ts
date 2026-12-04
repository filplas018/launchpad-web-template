import { describe, expect, it } from "vitest";

import { isActive } from "./navigation";

describe("isActive", () => {
  it.each([
    ["/sluzby", "/sluzby", true],
    ["/sluzby/konzultace", "/sluzby", true],
    ["/sluzbyx", "/sluzby", false],
    ["/", "/sluzby", false],
    ["/blog/sluzby", "/sluzby", false],
    ["/", "/", true],
    ["/sluzby", "/", false],
    ["/blog/novy", "/", false],
  ])("%s v sekci %s → %s", (pathname, href, expected) => {
    expect(isActive(pathname, href)).toBe(expected);
  });
});
