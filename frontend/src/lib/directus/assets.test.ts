import { describe, expect, it } from "vitest";

import { assetUrl, fileUrl, withImageUrls } from "./assets";

const PUBLIC_URL = "https://cms.example.cz";

describe("assetUrl", () => {
  it("ID souboru zakóduje do cesty /assets", () => {
    expect(assetUrl(PUBLIC_URL, "a b/c")).toBe("https://cms.example.cz/assets/a%20b%2Fc");
  });
});

describe("fileUrl", () => {
  it.each([
    ["ID souboru", "file-1", "https://cms.example.cz/assets/file-1"],
    ["rozbalený objekt souboru", { id: "file-2" }, "https://cms.example.cz/assets/file-2"],
    ["null", null, null],
    ["undefined", undefined, null],
    ["prázdné ID", "", null],
  ])("%s", (_case, file, expected) => {
    expect(fileUrl(PUBLIC_URL, file)).toBe(expected);
  });
});

describe("withImageUrls", () => {
  it("vybraná pole souborů nahradí URL obrázku, ostatní pole ponechá beze změny", () => {
    const item = { id: 1, title: "Konzultace", image: "file-1", icon_file: { id: "file-2" }, cover: null };

    expect(withImageUrls(PUBLIC_URL, item, ["image", "icon_file", "cover"])).toEqual({
      id: 1,
      title: "Konzultace",
      image: "https://cms.example.cz/assets/file-1",
      icon_file: "https://cms.example.cz/assets/file-2",
      cover: null,
    });
  });

  it("vstupní položku nemění", () => {
    const item = { image: "file-1" };

    withImageUrls(PUBLIC_URL, item, ["image"]);

    expect(item).toEqual({ image: "file-1" });
  });
});
