import { describe, expect, it } from "vitest";

import { revealDelay } from "./reveal";

describe("revealDelay", () => {
  it("zpoždění roste po sloupcích a v dalším řádku začíná znovu od nuly", () => {
    expect([0, 1, 2, 3, 4].map((index) => revealDelay(index))).toEqual([
      { "--reveal-delay": "0ms" },
      { "--reveal-delay": "90ms" },
      { "--reveal-delay": "180ms" },
      { "--reveal-delay": "0ms" },
      { "--reveal-delay": "90ms" },
    ]);
  });

  it("počet sloupců jde změnit", () => {
    expect(revealDelay(3, 2)).toEqual({ "--reveal-delay": "90ms" });
  });
});
