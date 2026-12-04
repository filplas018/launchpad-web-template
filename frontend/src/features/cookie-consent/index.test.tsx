// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CookieSettingsButton } from "./CookieSettingsButton";
import { CONSENT_CHANGE_EVENT, CONSENT_MAX_AGE_MS, CONSENT_STORAGE_KEY, CONSENT_VERSION } from "./consent";
import { CookieConsent } from "./index";

const GTM_SRC = "https://www.googletagmanager.com/gtm.js?id=GTM-TEST1";
const PRIVACY = { permalink: "/ochrana-osobnich-udaju", title: "Ochrana osobních údajů" };

function consentCommands(): unknown[][] {
  return (window.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((args) => args[0] === "consent");
}

function gtmScript() {
  return document.querySelector(`script[src="${GTM_SRC}"]`);
}

function storeChoice(analytics: boolean, marketing: boolean, savedAt = new Date()) {
  window.localStorage.setItem(
    CONSENT_STORAGE_KEY,
    JSON.stringify({ version: CONSENT_VERSION, analytics, marketing, updatedAt: savedAt.toISOString() }),
  );
}

function renderBanner() {
  return render(<CookieConsent gtmId="GTM-TEST1" privacyPage={PRIVACY} />);
}

beforeEach(() => {
  window.localStorage.clear();
  delete window.dataLayer;
  document.head.innerHTML = "";
});

describe("CookieConsent", () => {
  it("na serveru nic nevykreslí – volba je jen v prohlížeči (žádný hydration mismatch)", () => {
    expect(renderToString(<CookieConsent gtmId="GTM-TEST1" privacyPage={PRIVACY} />)).toBe("");
  });

  it("bez uložené volby zobrazí lištu s odkazem na podrobnosti, nastaví výchozí denied a GTM nenačte", () => {
    renderBanner();

    expect(screen.getByRole("dialog", { name: "Cookies a soukromí" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ochrana osobních údajů" })).toHaveAttribute("href", PRIVACY.permalink);
    expect(consentCommands()).toEqual([
      ["consent", "default", expect.objectContaining({ analytics_storage: "denied", ad_storage: "denied" })],
    ]);
    expect(gtmScript()).toBeNull();
  });

  it("bez stránky o ochraně údajů v Nastavení webu lišta odkaz nemá", () => {
    render(<CookieConsent gtmId="GTM-TEST1" privacyPage={null} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("Přijmout vše: uloží volbu, pošle consent update a načte GTM bez reloadu", async () => {
    renderBanner();

    await userEvent.click(screen.getByRole("button", { name: "Přijmout vše" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? "")).toMatchObject({
      version: CONSENT_VERSION,
      analytics: true,
      marketing: true,
    });
    expect(consentCommands().at(-1)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" },
    ]);
    expect(gtmScript()).not.toBeNull();
  });

  it("Odmítnout vše: uloží zamítnutí a GTM nenačte", async () => {
    renderBanner();

    await userEvent.click(screen.getByRole("button", { name: "Odmítnout vše" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(consentCommands().at(-1)).toEqual(["consent", "update", expect.objectContaining({ analytics_storage: "denied" })]);
    expect(gtmScript()).toBeNull();
  });

  it("Přijmout i Odmítnout vypadají stejně – volba není postrkovaná k souhlasu", () => {
    renderBanner();

    expect(screen.getByRole("button", { name: "Odmítnout vše" }).className).toBe(
      screen.getByRole("button", { name: "Přijmout vše" }).className,
    );
  });

  it("granulární volba: kategorie nejsou předem zaškrtnuté, uloží se jen Analytika", async () => {
    renderBanner();

    await userEvent.click(screen.getByRole("button", { name: "Nastavení" }));
    expect(screen.getByRole("checkbox", { name: /Analytika/ })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Marketing/ })).not.toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: /Analytika/ }));
    await userEvent.click(screen.getByRole("button", { name: "Uložit volbu" }));

    expect(consentCommands().at(-1)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
    expect(gtmScript()).not.toBeNull();
  });

  it("uloženou volbu použije při načtení stránky bez zobrazení lišty", () => {
    storeChoice(false, true);

    renderBanner();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(consentCommands()).toEqual([
      ["consent", "default", expect.anything()],
      ["consent", "update", expect.objectContaining({ ad_storage: "granted", analytics_storage: "denied" })],
    ]);
    expect(gtmScript()).not.toBeNull();
  });

  it("souhlas starší než 12 měsíců neplatí – lišta se zeptá znovu a GTM nenačte", () => {
    storeChoice(true, true, new Date(Date.now() - CONSENT_MAX_AGE_MS - 60_000));

    renderBanner();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(gtmScript()).toBeNull();
  });

  it("v patičce jde volbu změnit; přidání kategorie se projeví bez reloadu", async () => {
    storeChoice(true, false);
    const reload = vi.fn();
    vi.stubGlobal("location", { hostname: "localhost", reload });
    render(
      <>
        <CookieConsent gtmId="GTM-TEST1" privacyPage={PRIVACY} />
        <CookieSettingsButton />
      </>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Nastavení cookies" }));
    expect(screen.getByRole("checkbox", { name: /Analytika/ })).toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: /Marketing/ }));
    await userEvent.click(screen.getByRole("button", { name: "Uložit volbu" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(consentCommands().at(-1)).toEqual(["consent", "update", expect.objectContaining({ ad_storage: "granted" })]);
    expect(reload).not.toHaveBeenCalled();
  });

  it("odvolání souhlasu v patičce: hned denied, smaže cookies Google a načte stránku znovu bez GTM", async () => {
    storeChoice(true, true);
    document.cookie = "_ga=GA1.1.123; path=/";
    document.cookie = "_gcl_au=1.1.456; path=/";
    document.cookie = "jine=ponechat; path=/";
    const reload = vi.fn();
    vi.stubGlobal("location", { hostname: "localhost", reload });
    render(
      <>
        <CookieConsent gtmId="GTM-TEST1" privacyPage={PRIVACY} />
        <CookieSettingsButton />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Nastavení cookies" }));
    await userEvent.click(screen.getByRole("button", { name: "Odmítnout vše" }));

    expect(consentCommands().at(-1)).toEqual([
      "consent",
      "update",
      { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
    expect(document.cookie).toBe("jine=ponechat");
    expect(JSON.parse(window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? "")).toMatchObject({ analytics: false, marketing: false });
    expect(reload).toHaveBeenCalledOnce();
    document.cookie = "jine=; Max-Age=0; path=/";
  });

  it("reaguje na změnu volby v jiné záložce", () => {
    renderBanner();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    act(() => {
      storeChoice(false, false);
      window.dispatchEvent(new StorageEvent("storage", { key: CONSENT_STORAGE_KEY }));
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("po odpojení přestane poslouchat události", () => {
    const { unmount } = renderBanner();
    unmount();

    expect(() => window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT))).not.toThrow();
  });
});
