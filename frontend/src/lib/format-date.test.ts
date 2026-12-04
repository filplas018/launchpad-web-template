import { describe, expect, it } from "vitest";

import { formatDate } from "./format-date";

describe("formatDate", () => {
  it("formátuje česky v pražském čase", () => {
    expect(formatDate("2026-03-15T10:00:00Z")).toBe("15. března 2026");
  });

  it("půlnoc UTC je v Praze už další den", () => {
    expect(formatDate("2026-12-31T23:30:00Z")).toBe("1. ledna 2027");
  });
});
