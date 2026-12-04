// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ContactItem } from "@/lib/directus/pages";

import { balancedColumns, ContactCards } from "./index";

function contact(id: number, overrides: Partial<ContactItem> = {}): ContactItem {
  return { id, name: `Osoba ${id}`, position: null, phone: null, email: null, photo: null, silhouette: "male", ...overrides };
}

describe("balancedColumns", () => {
  it.each([
    [1, 4, 1],
    [2, 4, 2],
    [4, 4, 4],
    [5, 4, 3],
    [6, 4, 3],
    [7, 4, 4],
    [8, 4, 4],
    [9, 4, 3],
    [4, 3, 2],
    [5, 3, 3],
    [7, 3, 3],
  ])("%i osob, nejvýš %i v řadě → %i v řadě (vyrovnané řady)", (count, max, columns) => {
    expect(balancedColumns(count, max)).toBe(columns);
  });
});

describe("ContactCards", () => {
  it("osoba s fotkou, pozicí, telefonem a e-mailem", () => {
    render(
      <ContactCards
        contacts={[
          contact(1, {
            name: "Jana Nováková",
            position: "Obchodní zástupkyně",
            phone: "+420 777 123 456",
            email: "jana@example.cz",
            photo: "https://cms.example.cz/assets/file-1",
            silhouette: "female",
          }),
        ]}
      />,
    );

    const card = screen.getByRole("heading", { level: 3, name: "Jana Nováková" }).closest("li") as HTMLElement;
    expect(within(card).getByText("Obchodní zástupkyně")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /777 123 456/ })).toHaveAttribute("href", "tel:+420777123456");
    expect(within(card).getByRole("link", { name: /jana@example.cz/ })).toHaveAttribute("href", "mailto:jana@example.cz");
    expect(card.querySelector("img")).toHaveAttribute("alt", "");
    expect(card.querySelector("[data-silhouette]")).toBeNull();
  });

  it("bez fotky ukáže zvolenou siluetu; bez telefonu a e-mailu nemá odkazy", () => {
    render(<ContactCards contacts={[contact(1, { silhouette: "female" }), contact(2)]} />);

    const card = (name: string) => screen.getByRole("heading", { name }).closest("li");
    expect(card("Osoba 1")?.querySelector("[data-silhouette]")).toHaveAttribute("data-silhouette", "female");
    expect(card("Osoba 2")?.querySelector("[data-silhouette]")).toHaveAttribute("data-silhouette", "male");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("řada je široká na vyrovnaný počet karet: 5 osob → 3 + 2 (lg i xl)", () => {
    render(<ContactCards contacts={[1, 2, 3, 4, 5].map((id) => contact(id))} />);

    const list = screen.getByRole("list");
    expect(list.style.getPropertyValue("--contacts-row-lg")).toBe("54rem");
    expect(list.style.getPropertyValue("--contacts-row-xl")).toBe("54rem");
  });

  it("na tmavém pozadí tmavé karty", () => {
    render(<ContactCards contacts={[contact(1, { phone: "123 456 789", position: "Mistr" })]} tone="dark" />);

    expect(screen.getByRole("heading", { name: "Osoba 1" }).closest("li")).toHaveClass("bg-ink-soft");
    expect(screen.getByRole("link", { name: /123 456 789/ })).toHaveClass("text-white");
  });
});
