import { describe, expect, it } from "vitest";

import { isDismissed, serializeDismissal } from "./dismissal";

const NOW = new Date("2026-12-01T10:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

describe("zapamatování zavřeného banneru", () => {
  it("platí pro zavřený banner po zadaný počet dní", () => {
    const stored = serializeDismissal(5, 7, NOW);

    expect(JSON.parse(stored)).toEqual({ id: 5, until: "2026-12-08T10:00:00.000Z" });
    expect(isDismissed(stored, 5, new Date(NOW.getTime() + 7 * DAY_MS - 1))).toBe(true);
    expect(isDismissed(stored, 5, new Date(NOW.getTime() + 7 * DAY_MS))).toBe(false);
  });

  it("jiný banner (nová kampaň) se ukáže", () => {
    expect(isDismissed(serializeDismissal(5, 7, NOW), 6, NOW)).toBe(false);
  });

  it("chybějící nebo poškozený záznam = banner se ukáže", () => {
    expect(isDismissed(null, 5, NOW)).toBe(false);
    expect(isDismissed("{", 5, NOW)).toBe(false);
    expect(isDismissed(JSON.stringify({ id: 5 }), 5, NOW)).toBe(false);
    expect(isDismissed(JSON.stringify({ id: 5, until: "zítra" }), 5, NOW)).toBe(false);
  });
});
