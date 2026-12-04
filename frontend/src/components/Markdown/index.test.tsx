// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Markdown } from "./index";

describe("Markdown", () => {
  it("vykreslí Markdown včetně GFM tabulek", () => {
    render(<Markdown content={"## Nadpis\n\n| a | b |\n|---|---|\n| 1 | 2 |"} />);

    expect(screen.getByRole("heading", { level: 2, name: "Nadpis" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("raw HTML z CMS zahodí a nebezpečné odkazy zneškodní", () => {
    const { container } = render(
      <Markdown content={'<script>alert(1)</script><img src=x onerror="alert(1)">\n\n[klik](javascript:alert(1))'} />,
    );

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("klik")).not.toHaveAttribute("href", expect.stringContaining("javascript"));
  });
});
