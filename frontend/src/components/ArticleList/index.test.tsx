// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ArticleList } from "./index";

const article = (id: number) => ({ id, title: `Článek ${id}`, slug: `clanek-${id}`, perex: null, published_at: null, coverUrl: null });

describe("ArticleList", () => {
  it("bez článků zobrazí text prázdného výpisu z CMS", () => {
    render(<ArticleList articles={[]} emptyText="Zatím tu nejsou žádné aktuality." />);

    expect(screen.getByText("Zatím tu nejsou žádné aktuality.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("bez článků a bez textu z CMS nevykreslí nic", () => {
    const { container } = render(<ArticleList articles={[]} emptyText={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("vypíše články v pořadí z CMS a text prázdného výpisu skryje", () => {
    render(<ArticleList articles={[article(2), article(1)]} emptyText="Zatím tu nejsou žádné aktuality." />);

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Článek 2", "Článek 1"]);
    expect(screen.queryByText("Zatím tu nejsou žádné aktuality.")).not.toBeInTheDocument();
  });
});
