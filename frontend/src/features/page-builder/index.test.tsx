// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Page, PageBlock } from "@/lib/directus/pages";

import { PageBlocks } from "./index";

// Bloky nahradí zástupné komponenty (některé si načítají data z CMS) – test ověřuje, který blok
// se pro který typ vykreslí a v jakém pořadí.
const stub = vi.hoisted(() => (name: string) => {
  function StubBlock({ block }: { block: { title?: string | null } }) {
    return <p data-block={name}>{block.title}</p>;
  }
  return StubBlock;
});

vi.mock("./blocks/ArticlesBlock", () => ({ ArticlesBlock: stub("ArticlesBlock") }));
vi.mock("./blocks/ContactsBlock", () => ({ ContactsBlock: stub("ContactsBlock") }));
vi.mock("./blocks/CtaBlock", () => ({ CtaBlock: stub("CtaBlock") }));
vi.mock("./blocks/FaqBlock", () => ({ FaqBlock: stub("FaqBlock") }));
vi.mock("./blocks/FeatureBandBlock", () => ({ FeatureBandBlock: stub("FeatureBandBlock") }));
vi.mock("./blocks/FormBlock", () => ({ FormBlock: stub("FormBlock") }));
vi.mock("./blocks/HeroBlock", () => ({ HeroBlock: stub("HeroBlock") }));
vi.mock("./blocks/ImageTextBlock", () => ({ ImageTextBlock: stub("ImageTextBlock") }));
vi.mock("./blocks/LocationsBlock", () => ({ LocationsBlock: stub("LocationsBlock") }));
vi.mock("./blocks/ServicesBlock", () => ({ ServicesBlock: stub("ServicesBlock") }));
vi.mock("./blocks/StatsBlock", () => ({ StatsBlock: stub("StatsBlock") }));
vi.mock("./blocks/StepsBlock", () => ({ StepsBlock: stub("StepsBlock") }));
vi.mock("./blocks/TextBlock", () => ({ TextBlock: stub("TextBlock") }));
vi.mock("./blocks/TilesBlock", () => ({ TilesBlock: stub("TilesBlock") }));

function page(blocks: PageBlock[]): Page {
  return { id: 1, title: "Kontakt", permalink: "/kontakt", seo_title: null, seo_description: null, seo_image: null, blocks };
}

function renderedBlocks(container: HTMLElement) {
  return Array.from(container.querySelectorAll("[data-block]"), (element) => [
    element.getAttribute("data-block"),
    element.textContent,
  ]);
}

describe("PageBlocks", () => {
  it("každý typ bloku vykreslí jeho komponentou v pořadí z CMS", () => {
    const blocks: PageBlock[] = [
      { id: 1, collection: "block_hero", item: { id: 1, title: "Hero", image: null } },
      { id: 2, collection: "block_text", item: { id: 1, title: "Text", location: null } },
      { id: 3, collection: "block_stats", item: { id: 1, title: "Čísla" } },
      { id: 4, collection: "block_services", item: { id: 1, title: "Služby" } },
      { id: 5, collection: "block_tiles", item: { id: 1, title: "Dlaždice", variant: "cards", tiles: [] } },
      { id: 7, collection: "block_image_text", item: { id: 1, title: "Fotka a text", image: null } },
      { id: 8, collection: "block_feature_band", item: { id: 1, title: "Pás", image: null } },
      { id: 9, collection: "block_steps", item: { id: 1, title: "Postup" } },
      { id: 10, collection: "block_faq", item: { id: 1, title: "Otázky" } },
      { id: 11, collection: "block_locations", item: { id: 1, title: "Provozovny" } },
      { id: 12, collection: "block_form", item: { id: 1, location: null, title: "Formulář" } },
      { id: 13, collection: "block_cta", item: { id: 1, title: "Výzva" } },
      { id: 14, collection: "block_articles", item: { id: 1, title: "Aktuality" } },
      { id: 16, collection: "block_contacts", item: { id: 1, title: "Lidé", contacts: [] } },
      // Stejný typ bloku může být na stránce víckrát
      { id: 15, collection: "block_text", item: { id: 2, title: "Druhý text", location: null } },
    ];

    const { container } = render(<PageBlocks page={page(blocks)} />);

    expect(renderedBlocks(container)).toEqual([
      ["HeroBlock", "Hero"],
      ["TextBlock", "Text"],
      ["StatsBlock", "Čísla"],
      ["ServicesBlock", "Služby"],
      ["TilesBlock", "Dlaždice"],
      ["ImageTextBlock", "Fotka a text"],
      ["FeatureBandBlock", "Pás"],
      ["StepsBlock", "Postup"],
      ["FaqBlock", "Otázky"],
      ["LocationsBlock", "Provozovny"],
      ["FormBlock", "Formulář"],
      ["CtaBlock", "Výzva"],
      ["ArticlesBlock", "Aktuality"],
      ["ContactsBlock", "Lidé"],
      ["TextBlock", "Druhý text"],
    ]);
  });

  it("stránka začínající úvodní fotkou nemá navíc pruh s názvem stránky", () => {
    render(
      <PageBlocks
        page={page([
          { id: 1, collection: "block_hero", item: { id: 1, title: "Napište nám", image: null } },
          { id: 2, collection: "block_text", item: { id: 1, title: "Text", location: null } },
        ])}
      />,
    );

    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("stránka bez úvodní fotky na začátku dostane nahoře pruh s názvem stránky", () => {
    const { container } = render(
      <PageBlocks
        page={page([
          { id: 1, collection: "block_text", item: { id: 1, title: "Text", location: null } },
          { id: 2, collection: "block_hero", item: { id: 1, title: "Hero níž na stránce", image: null } },
        ])}
      />,
    );

    const title = screen.getByRole("heading", { level: 1, name: "Kontakt" });
    expect(title.compareDocumentPosition(screen.getByText("Text"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(renderedBlocks(container)).toEqual([
      ["TextBlock", "Text"],
      ["HeroBlock", "Hero níž na stránce"],
    ]);
  });

  it("blok neznámého typu se nevykreslí a zbytek stránky zůstane", () => {
    const unknownBlock = { id: 1, collection: "block_carousel", item: { id: 1 } } as unknown as PageBlock;

    const { container } = render(
      <PageBlocks
        page={page([unknownBlock, { id: 2, collection: "block_text", item: { id: 1, title: "Text", location: null } }])}
      />,
    );

    expect(renderedBlocks(container)).toEqual([["TextBlock", "Text"]]);
  });

  it("stránka bez bloků zobrazí aspoň pruh s názvem", () => {
    render(<PageBlocks page={page([])} />);

    expect(screen.getByRole("heading", { level: 1, name: "Kontakt" })).toBeInTheDocument();
  });
});
