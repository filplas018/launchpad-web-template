// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./index";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

const PROPS: ComponentProps<typeof SiteHeader> = {
  siteName: "Launchpad",
  logoUrl: "https://cms.example.cz/assets/logo",
  logoInvertedUrl: "https://cms.example.cz/assets/logo-inverted",
  links: [
    { id: 1, label: "Služby", href: "/sluzby" },
    { id: 2, label: "Obchod", href: "/obchod" },
    { id: 3, label: "Aktuality", href: "/blog" },
    { id: 4, label: "Kontakt", href: "/kontakt" },
  ],
  ctaLabel: "Napište nám",
  ctaUrl: "/kontakt#formular",
  phone: "+420 123 456 789",
};

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });
}

function mainNavigation() {
  return within(screen.getByRole("navigation", { name: "Hlavní navigace" }));
}

// jsdom neumí přejít na jiný dokument – kliknutí na odkaz proběhne, navigace se zastaví
function preventNavigation(event: MouseEvent) {
  event.preventDefault();
}

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/");
  document.addEventListener("click", preventNavigation);
});

afterEach(() => {
  document.removeEventListener("click", preventNavigation);
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("SiteHeader", () => {
  it("vypíše odkazy menu z CMS v jejich pořadí a na úvodní stránce žádný neoznačí jako aktivní", () => {
    render(<SiteHeader {...PROPS} />);

    const links = mainNavigation().getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Služby", "/sluzby"],
      ["Obchod", "/obchod"],
      ["Aktuality", "/blog"],
      ["Kontakt", "/kontakt"],
    ]);
    expect(links.filter((link) => link.hasAttribute("aria-current"))).toEqual([]);
  });

  it("odkaz na úvodní stránku je aktivní jen na úvodní stránce", () => {
    const links = [{ id: 9, label: "Úvod", href: "/" }, ...PROPS.links];
    vi.mocked(usePathname).mockReturnValue("/sluzby");
    const { rerender } = render(<SiteHeader {...PROPS} links={links} />);

    expect(mainNavigation().getByRole("link", { name: "Úvod" })).not.toHaveAttribute("aria-current");
    expect(mainNavigation().getByRole("link", { name: "Služby" })).toHaveAttribute("aria-current", "page");

    vi.mocked(usePathname).mockReturnValue("/");
    rerender(<SiteHeader {...PROPS} links={links} />);

    expect(mainNavigation().getByRole("link", { name: "Úvod" })).toHaveAttribute("aria-current", "page");
  });

  it("bez odkazů v menu vykreslí prázdnou navigaci", () => {
    render(<SiteHeader {...PROPS} links={[]} />);

    expect(mainNavigation().queryAllByRole("link")).toEqual([]);
  });

  it("na detailu článku označí jako aktivní Aktuality", () => {
    vi.mocked(usePathname).mockReturnValue("/blog/prvni-clanek");
    render(<SiteHeader {...PROPS} />);

    expect(mainNavigation().getByRole("link", { name: "Aktuality" })).toHaveAttribute("aria-current", "page");
    expect(mainNavigation().getByRole("link", { name: "Služby" })).not.toHaveAttribute("aria-current");
  });

  it("nad hero ukazuje světlé logo, po odscrollování tmavé", () => {
    render(<SiteHeader {...PROPS} />);
    const logo = () => screen.getByRole("img", { name: "Launchpad" });

    expect(logo()).toHaveAttribute("src", PROPS.logoInvertedUrl);
    expect(logo().closest("a")).toHaveAttribute("href", "/");

    scrollTo(200);
    expect(logo()).toHaveAttribute("src", PROPS.logoUrl);

    scrollTo(0);
    expect(logo()).toHaveAttribute("src", PROPS.logoInvertedUrl);
  });

  it("bez loga v CMS zobrazí název webu textem", () => {
    render(<SiteHeader {...PROPS} logoUrl={null} logoInvertedUrl={null} />);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Launchpad" })).toHaveAttribute("href", "/");
  });

  it("výzva v hlavičce vede na adresu z Nastavení webu", () => {
    render(<SiteHeader {...PROPS} />);

    expect(screen.getByRole("link", { name: "Napište nám" })).toHaveAttribute("href", "/kontakt#formular");
  });

  it("mobilní menu otevře a zavře tlačítko; otevřené menu přepne na tmavé logo", async () => {
    render(<SiteHeader {...PROPS} />);
    const toggle = screen.getByRole("button", { name: "Otevřít menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobilní navigace" })).not.toBeInTheDocument();

    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName("Zavřít menu");
    expect(toggle).toHaveAttribute("aria-controls", screen.getByRole("navigation", { name: "Mobilní navigace" }).id);
    expect(screen.getByRole("img", { name: "Launchpad" })).toHaveAttribute("src", PROPS.logoUrl);

    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobilní navigace" })).not.toBeInTheDocument();
  });

  it("mobilní menu označí aktivní stránku, nabídne výzvu i telefon a po kliknutí na odkaz se zavře", async () => {
    vi.mocked(usePathname).mockReturnValue("/kontakt");
    render(<SiteHeader {...PROPS} />);
    await userEvent.click(screen.getByRole("button", { name: "Otevřít menu" }));
    const mobile = within(screen.getByRole("navigation", { name: "Mobilní navigace" }));

    expect(mobile.getByRole("link", { name: "Kontakt" })).toHaveAttribute("aria-current", "page");
    expect(mobile.getByRole("link", { name: "Napište nám" })).toHaveAttribute("href", "/kontakt#formular");
    expect(mobile.getByRole("link", { name: "+420 123 456 789" })).toHaveAttribute("href", "tel:+420123456789");

    await userEvent.click(mobile.getByRole("link", { name: "Obchod" }));

    expect(screen.queryByRole("navigation", { name: "Mobilní navigace" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Otevřít menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("mobilní menu se zavře i po kliknutí na výzvu", async () => {
    render(<SiteHeader {...PROPS} />);
    await userEvent.click(screen.getByRole("button", { name: "Otevřít menu" }));
    const mobile = within(screen.getByRole("navigation", { name: "Mobilní navigace" }));

    await userEvent.click(mobile.getByRole("link", { name: "Napište nám" }));

    expect(screen.queryByRole("navigation", { name: "Mobilní navigace" })).not.toBeInTheDocument();
  });

  it("mobilní menu se zavře i po kliknutí na logo", async () => {
    render(<SiteHeader {...PROPS} />);
    await userEvent.click(screen.getByRole("button", { name: "Otevřít menu" }));

    await userEvent.click(screen.getByRole("link", { name: "Launchpad" }));

    expect(screen.queryByRole("navigation", { name: "Mobilní navigace" })).not.toBeInTheDocument();
  });

  it.each([
    ["bez adresy", { ctaUrl: null }],
    ["bez textu", { ctaLabel: null }],
  ])("výzvu %s nevykreslí ani v mobilním menu", async (_name, props) => {
    render(<SiteHeader {...PROPS} {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Otevřít menu" }));

    expect(screen.queryByRole("link", { name: "Napište nám" })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/kontakt#formular"]')).toBeNull();
  });

  it("bez výzvy a telefonu v CMS je nevykreslí", async () => {
    render(<SiteHeader {...PROPS} ctaLabel={null} phone={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Otevřít menu" }));

    expect(screen.queryByRole("link", { name: "Napište nám" })).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });
});
