import { describe, expect, it } from "vitest";

import directusImageLoader from "./image-loader";

describe("directusImageLoader", () => {
  it("k assetu Directusu přidá jen klíč presetu (jiné transformace Directus nepovolí)", () => {
    const url = new URL(directusImageLoader({ src: "https://cms.example.cz/assets/abc-123", width: 640, quality: 60 }));

    expect(url.origin + url.pathname).toBe("https://cms.example.cz/assets/abc-123");
    expect(Object.fromEntries(url.searchParams)).toEqual({ key: "web-640" });
  });

  it.each([
    [1, "web-64"],
    [300, "web-384"],
    [1081, "web-1280"],
    [3840, "web-2560"],
  ])("šířka %i → nejbližší větší preset %s, nad největším největší", (width, key) => {
    const url = new URL(directusImageLoader({ src: "https://cms.example.cz/assets/abc", width }));

    expect(url.searchParams.get("key")).toBe(key);
  });

  it("statické soubory z /public vrací beze změny", () => {
    expect(directusImageLoader({ src: "/logo.png", width: 256 })).toBe("/logo.png");
  });
});
