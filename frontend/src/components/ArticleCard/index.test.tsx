// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ArticleCard } from "./index";

const BASE = { id: 1, title: "První článek", slug: "prvni-clanek", perex: null, published_at: null, coverUrl: null };

describe("ArticleCard", () => {
  it("odkazuje na detail článku; bez obálky, data a perexu je nevykresluje", () => {
    const { container } = render(<ArticleCard article={BASE} />);

    expect(screen.getByRole("link", { name: "První článek" })).toHaveAttribute("href", "/blog/prvni-clanek");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("time")).toBeNull();
    expect(container.querySelector("p")).toBeNull();
  });

  it("zobrazí obálku, datum publikace a perex", () => {
    const { container } = render(
      <ArticleCard
        article={{
          ...BASE,
          perex: "Krátký úvod",
          published_at: "2026-03-15T10:00:00Z",
          coverUrl: "https://cms.example.cz/assets/abc",
        }}
      />,
    );

    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.getByText("15. března 2026")).toHaveAttribute("datetime", "2026-03-15T10:00:00Z");
    expect(screen.getByText("Krátký úvod")).toBeInTheDocument();
  });
});
