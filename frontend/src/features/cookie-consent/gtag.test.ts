// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteTrackingCookies, loadGtm, setDefaultConsent, updateConsent } from "./gtag";

beforeEach(() => {
  delete window.dataLayer;
  document.head.innerHTML = "";
});

describe("gtag consent", () => {
  it("výchozí stav zamítne všechna úložiště a do dataLayer vloží objekt arguments jako gtag snippet", () => {
    setDefaultConsent();

    const [entry] = window.dataLayer ?? [];
    expect(Object.prototype.toString.call(entry)).toBe("[object Arguments]");
    expect(Array.from(entry as ArrayLike<unknown>)).toEqual([
      "consent",
      "default",
      { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
  });

  it("update připojí nový stav za výchozí", () => {
    setDefaultConsent();
    updateConsent({ analytics: true, marketing: true });

    expect(window.dataLayer).toHaveLength(2);
    expect(Array.from(window.dataLayer?.[1] as ArrayLike<unknown>)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" },
    ]);
  });
});

describe("loadGtm", () => {
  it("vloží skript GTM jen jednou a zahájí kontejner událostí gtm.js", () => {
    loadGtm("GTM-ABC123");
    loadGtm("GTM-ABC123");

    const scripts = document.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.src).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-ABC123");
    expect(scripts[0]?.async).toBe(true);
    expect(window.dataLayer).toEqual([{ "gtm.start": expect.any(Number), event: "gtm.js" }]);
  });
});

describe("deleteTrackingCookies", () => {
  it("smaže jen cookies Google na hostiteli i nadřazených doménách, ostatní nechá", () => {
    vi.stubGlobal("location", { hostname: "www.kuchyne-coufal.cz" });
    vi.spyOn(Document.prototype, "cookie", "get").mockReturnValue("_ga=GA1.1.1; theme=dark; _ga_ABC=GS1; _gcl_au=1.1");
    const writes: string[] = [];
    vi.spyOn(Document.prototype, "cookie", "set").mockImplementation((value: string) => {
      writes.push(value);
    });

    deleteTrackingCookies();

    expect(writes).toEqual(
      ["_ga", "_ga_ABC", "_gcl_au"].flatMap((name) => [
        `${name}=; Max-Age=0; path=/`,
        `${name}=; Max-Age=0; path=/; domain=.www.kuchyne-coufal.cz`,
        `${name}=; Max-Age=0; path=/; domain=.kuchyne-coufal.cz`,
      ]),
    );
  });
});
