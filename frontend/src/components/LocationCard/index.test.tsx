// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { LocationItem } from "@/lib/directus/collections";

import { LocationCard } from "./index";

const SHOP: LocationItem = {
  id: 2,
  name: "Pobočka Brno",
  street: "Hlavní 12",
  city: "Benešov",
  map_url: "https://mapy.cz/s/abc",
  phone: "+420 123 456 789",
  email: " brno@example.cz ",
  opening_hours: [
    { days: "Po–Pá", hours: "8:00–17:00" },
    { days: "So", hours: "8:00–11:00" },
  ],
  note: "Mimo otevírací dobu po telefonické domluvě.",
};

const BARE: LocationItem = { id: 1, name: "Launchpad s.r.o." };

describe("LocationCard", () => {
  it("zobrazí adresu s odkazem na mapu v novém okně, telefon, e-mail, otevírací dobu a poznámku", () => {
    render(<LocationCard location={SHOP} />);

    expect(screen.getByRole("heading", { name: "Pobočka Brno" })).toBeInTheDocument();
    const map = screen.getByRole("link", { name: "Hlavní 12, Benešov" });
    expect(map).toHaveAttribute("href", "https://mapy.cz/s/abc");
    expect(map).toHaveAttribute("target", "_blank");
    expect(map).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: /^Telefon:\s*\+420 123 456 789$/ })).toHaveAttribute("href", "tel:+420123456789");
    expect(screen.getByRole("link", { name: /^E-mail:\s*brno@example\.cz$/ })).toHaveAttribute("href", "mailto:brno@example.cz");
    expect(screen.getByText("Otevírací doba")).toBeInTheDocument();
    expect(
      Array.from(document.querySelectorAll("dt"), (term) => [term.textContent, term.nextElementSibling?.textContent]),
    ).toEqual([
      ["Po–Pá", "8:00–17:00"],
      ["So", "8:00–11:00"],
    ]);
    expect(screen.getByText("Mimo otevírací dobu po telefonické domluvě.")).toBeInTheDocument();
  });

  it("adresu bez odkazu na mapu vypíše jako text; chybějící část adresy vynechá", () => {
    render(<LocationCard location={{ ...BARE, city: "Benešov", map_url: null }} />);

    expect(screen.getByText("Benešov")).toBeInTheDocument();
    expect(screen.getByText("Benešov").closest("a")).toBeNull();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("bez kontaktních údajů vykreslí jen název; prázdnou otevírací dobu nezobrazí", () => {
    const { container } = render(<LocationCard location={{ ...BARE, opening_hours: [] }} />);

    expect(screen.getByRole("heading", { name: "Launchpad s.r.o." })).toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    expect(screen.queryByText("Otevírací doba")).not.toBeInTheDocument();
    expect(container.querySelector("p")).toBeNull();
  });

  it("vlastní nadpis nahradí název provozovny a pod údaje vloží obsah karty", () => {
    render(
      <LocationCard location={SHOP} tone="dark" title="Kde nás najdete">
        <button type="button">Napsat pobočce</button>
      </LocationCard>,
    );

    expect(screen.getByRole("heading", { name: "Kde nás najdete" })).toBeInTheDocument();
    expect(screen.queryByText("Pobočka Brno")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Napsat pobočce" })).toBeInTheDocument();
  });
});
