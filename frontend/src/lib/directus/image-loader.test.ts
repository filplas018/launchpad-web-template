import { describe, expect, it } from "vitest";

import directusImageLoader from "./image-loader";

describe("directusImageLoader", () => {
  it("přidá k assetu Directusu transformace šířky, kvality a formátu WebP", () => {
    const url = new URL(directusImageLoader({ src: "https://cms.example.cz/assets/abc-123", width: 640, quality: 60 }));

    expect(url.origin + url.pathname).toBe("https://cms.example.cz/assets/abc-123");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      width: "640",
      quality: "60",
      format: "webp",
      withoutEnlargement: "true",
    });
  });

  it("bez zadané kvality použije 75", () => {
    const url = new URL(directusImageLoader({ src: "https://cms.example.cz/assets/abc", width: 1080 }));

    expect(url.searchParams.get("quality")).toBe("75");
  });

  it("statické soubory z /public vrací beze změny", () => {
    expect(directusImageLoader({ src: "/logo.png", width: 256 })).toBe("/logo.png");
  });
});
