// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Section, toneOf } from "./index";

describe("Section", () => {
  it("vykreslí obsah v sekci s kotvou pro odkazy", () => {
    const { container } = render(
      <Section id="formular" background="dark" narrow>
        <p>Obsah sekce</p>
      </Section>,
    );

    const section = container.querySelector("section");
    expect(section).toHaveAttribute("id", "formular");
    expect(section).toContainElement(screen.getByText("Obsah sekce"));
  });

  it("bez pozadí z CMS (null) se vykreslí bez kotvy", () => {
    const { container } = render(
      <Section background={null}>
        <p>Obsah sekce</p>
      </Section>,
    );

    expect(container.querySelector("section")).not.toHaveAttribute("id");
    expect(screen.getByText("Obsah sekce")).toBeInTheDocument();
  });
});

describe("toneOf", () => {
  it.each([
    ["dark", "dark"],
    ["white", "light"],
    ["surface", "light"],
    [null, "light"],
    [undefined, "light"],
  ] as const)("pozadí %s → nadpisy %s", (background, tone) => {
    expect(toneOf(background)).toBe(tone);
  });
});
