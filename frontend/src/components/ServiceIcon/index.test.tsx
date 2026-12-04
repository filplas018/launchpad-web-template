// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ServiceIcon } from "./index";

function iconMarkup(name: Parameters<typeof ServiceIcon>[0]["name"]): string {
  return render(<ServiceIcon name={name} />).container.innerHTML;
}

describe("ServiceIcon", () => {
  it("vykreslí ikonu zvolenou v CMS jako dekorativní (skrytou čtečkám)", () => {
    const { container } = render(<ServiceIcon name="wrench" className="size-8" />);
    const svg = container.querySelector("svg");

    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("size-8");
    expect(iconMarkup("wrench")).not.toBe(iconMarkup("sparkles"));
  });

  it.each([null, undefined])("bez zvolené ikony (%s) použije výchozí hvězdičky", (name) => {
    expect(iconMarkup(name)).toBe(iconMarkup("sparkles"));
  });
});
