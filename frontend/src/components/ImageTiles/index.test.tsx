// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { type ImageTile, ImageTiles } from "./index";

function tiles(count: number): ImageTile[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    title: `Dlaždice ${index + 1}`,
    text: index === 0 ? "Popis první" : null,
    image: index === 0 ? "https://cms.example.cz/assets/file-1" : null,
  }));
}

function tileSpans() {
  return screen.getAllByRole("listitem").map((item) => item.className.match(/lg:col-span-\d/)?.[0]);
}

describe("ImageTiles", () => {
  it.each([
    [3, ["lg:col-span-2", "lg:col-span-2", "lg:col-span-2"]],
    [4, ["lg:col-span-2", "lg:col-span-2", "lg:col-span-2", "lg:col-span-6"]],
    [5, ["lg:col-span-2", "lg:col-span-2", "lg:col-span-2", "lg:col-span-3", "lg:col-span-3"]],
  ])("text přes fotku: %i dlaždic – neúplná poslední řada se roztáhne na celou šířku", (count, spans) => {
    render(<ImageTiles tiles={tiles(count)} variant="overlay" />);

    expect(tileSpans()).toEqual(spans);
  });

  it.each(["overlay", "cards"] as const)("%s: nadpis, nepovinný text a dekorativní fotka jen u dlaždic s fotkou", (variant) => {
    const { container } = render(<ImageTiles tiles={tiles(2)} variant={variant} />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Dlaždice 1",
      "Dlaždice 2",
    ]);
    expect(screen.getByText("Popis první")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")[1]?.querySelector("p")).toBeNull();
    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute("alt", "");
  });

  it("karty nemají roztahování přes sloupce", () => {
    render(<ImageTiles tiles={tiles(4)} variant="cards" />);

    expect(tileSpans()).toEqual([undefined, undefined, undefined, undefined]);
  });
});
