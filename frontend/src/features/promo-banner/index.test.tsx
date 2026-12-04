// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type Lenis from "lenis";
import { useLenis } from "lenis/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PromoBannerItem } from "@/lib/directus/promo-banner";

import { CONSENT_CHANGE_EVENT, CONSENT_STORAGE_KEY, serializeConsent } from "../cookie-consent/consent";
import { DISMISSAL_STORAGE_KEY, serializeDismissal } from "./dismissal";
import { PromoBanner } from "./index";

vi.mock("lenis/react", () => ({ useLenis: vi.fn() }));

const BANNER: PromoBannerItem = {
  id: 3,
  title: "Vánoční akce",
  text: "Sleva **20 %** do konce roku.",
  image: "https://cms.example.cz/assets/file-3",
  button_label: "Chci slevu",
  button_url: "#akce",
  layout: "stacked",
  theme: "light",
  delay: 0,
  dismiss_days: 7,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function renderBanner(overrides: Partial<PromoBannerItem> = {}, waitForConsent = false) {
  return render(<PromoBanner banner={{ ...BANNER, ...overrides }} waitForConsent={waitForConsent} />);
}

const dialog = () => screen.findByRole("dialog", { name: BANNER.title });

function storedDismissal() {
  return JSON.parse(window.localStorage.getItem(DISMISSAL_STORAGE_KEY) ?? "null") as { id: number; until: string } | null;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(useLenis).mockReturnValue(undefined);
  // jsdom modální <dialog> neumí – stačí atribut open (podle něj ho vidí i testing-library)
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PromoBanner", () => {
  it("na serveru je zavřený – otevře se až v prohlížeči", () => {
    expect(renderToString(<PromoBanner banner={BANNER} waitForConsent={false} />)).not.toMatch(/<dialog[^>]* open/);
  });

  it("otevře se až po nastavené prodlevě", () => {
    vi.useFakeTimers();
    renderBanner({ delay: 2 });

    act(() => vi.advanceTimersByTime(1_999));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("dialog", { name: BANNER.title })).toBeInTheDocument();
  });

  it("ukáže nadpis, text z Markdownu, obrázek a tlačítko", async () => {
    renderBanner();

    const banner = await dialog();
    expect(banner).toContainElement(screen.getByRole("heading", { level: 2, name: BANNER.title }));
    expect(screen.getByText("20 %").tagName).toBe("STRONG");
    expect(banner.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getByRole("link", { name: "Chci slevu" })).toHaveAttribute("href", "#akce");
  });

  it("křížek banner zavře a prohlížeč si to pamatuje zadaný počet dní", async () => {
    const before = Date.now();
    const { unmount } = renderBanner();

    await userEvent.click(within(await dialog()).getByRole("button", { name: "Zavřít" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    const stored = storedDismissal();
    expect(stored?.id).toBe(BANNER.id);
    expect(Date.parse(stored?.until ?? "") - before).toBeGreaterThanOrEqual(7 * DAY_MS);

    // Další stránka: banner zůstane zavřený
    unmount();
    vi.useFakeTimers();
    renderBanner();
    act(() => vi.runAllTimers());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("zavře ho i Esc, klik na zatmavené pozadí a klik na tlačítko – klik do banneru ne", async () => {
    renderBanner();
    const banner = await dialog();

    await userEvent.click(screen.getByText(/do konce roku/));
    expect(banner).toHaveAttribute("open");

    fireEvent.click(banner);
    expect(banner).not.toHaveAttribute("open");

    window.localStorage.clear();
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: DISMISSAL_STORAGE_KEY })));
    await dialog();
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(banner, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(banner).not.toHaveAttribute("open");

    window.localStorage.clear();
    act(() => window.dispatchEvent(new StorageEvent("storage", { key: DISMISSAL_STORAGE_KEY })));
    await userEvent.click(screen.getByRole("link", { name: "Chci slevu" }));
    expect(banner).not.toHaveAttribute("open");
    expect(storedDismissal()?.id).toBe(BANNER.id);
  });

  it("jiný banner než zavřený se ukáže, zavřený po uplynutí doby taky", async () => {
    window.localStorage.setItem(DISMISSAL_STORAGE_KEY, serializeDismissal(99, 7, new Date()));
    const { unmount } = renderBanner();
    await dialog();
    unmount();

    window.localStorage.setItem(
      DISMISSAL_STORAGE_KEY,
      serializeDismissal(BANNER.id, 7, new Date(Date.now() - 7 * DAY_MS - 1_000)),
    );
    renderBanner();
    await dialog();
  });

  it("na webu s cookie lištou počká na volbu v ní", () => {
    vi.useFakeTimers();
    renderBanner({}, true);
    act(() => vi.runAllTimers());
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent({ analytics: false, marketing: false }, new Date()));
      window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    });
    act(() => vi.runAllTimers());

    expect(screen.getByRole("dialog", { name: BANNER.title })).toBeInTheDocument();
  });

  it("zastaví plynulé scrollování, dokud je otevřený", async () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    vi.mocked(useLenis).mockReturnValue(lenis as unknown as Lenis);
    renderBanner();

    await userEvent.click(within(await dialog()).getByRole("button", { name: "Zavřít" }));

    expect(lenis.stop).toHaveBeenCalledOnce();
    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("obrázek vlevo a text vpravo", async () => {
    renderBanner({ layout: "split", theme: "dark" });

    const banner = await dialog();
    expect(banner.firstElementChild).toHaveClass("md:grid-cols-2", "bg-ink");
    expect(banner.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("bez obrázku, textu a odkazu zůstane jen nadpis", async () => {
    renderBanner({ layout: "split", image: null, text: null, button_url: null });

    const banner = await dialog();
    expect(banner.firstElementChild).not.toHaveClass("md:grid-cols-2");
    expect(banner.querySelector("img")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("odkaz bez textu tlačítka tlačítko nevykreslí", async () => {
    renderBanner({ button_label: null });

    await dialog();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("jen obrázek: nadpis je popis obrázku, klik na obrázek vede na odkaz a banner zavře", async () => {
    renderBanner({ layout: "image", theme: "brand" });

    const banner = await dialog();
    expect(screen.getByRole("heading", { name: BANNER.title })).toHaveClass("sr-only");
    expect(screen.queryByText(/do konce roku/)).toBeNull();
    await userEvent.click(screen.getByRole("link", { name: BANNER.title }));
    expect(banner).not.toHaveAttribute("open");
  });

  it("jen obrázek bez odkazu je obrázek bez odkazu", async () => {
    renderBanner({ layout: "image", button_url: null });

    expect((await dialog()).querySelector("img")).toHaveAttribute("alt", BANNER.title);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("jen obrázek bez nahraného obrázku ukáže aspoň text; barva webu má tmavé tlačítko", async () => {
    renderBanner({ layout: "image", theme: "brand", image: null });

    await dialog();
    expect(screen.getByRole("heading", { name: BANNER.title })).not.toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "Chci slevu" })).toHaveClass("bg-ink");
  });
});
