import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchSingleton } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchSingleton: vi.fn() }));

const { getSiteSettings, MissingSiteSettingsError } = await import("./settings");
const fetchSingletonMock = vi.mocked(fetchSingleton);

beforeEach(() => {
  fetchSingletonMock.mockReset();
});

describe("getSiteSettings", () => {
  it("načte nastavení i s odkazem na stránku o ochraně údajů a provozovnou formuláře služby, loga převede na URL", async () => {
    const stored = {
      id: 1,
      site_name: "Launchpad",
      logo: "logo-file",
      logo_inverted: { id: "logo-inverted-file" },
      og_image: null,
      privacy_page: { permalink: "/ochrana-osobnich-udaju", title: "Ochrana osobních údajů" },
      service_form_location: { id: 1, name: "Sídlo" },
    };
    fetchSingletonMock.mockResolvedValue(stored);

    const settings = await getSiteSettings();

    expect(fetchSingletonMock).toHaveBeenCalledExactlyOnceWith(
      "http://acme_directus:8055",
      "site_settings",
      { fields: expect.stringMatching(/^\*,privacy_page\.permalink,privacy_page\.title,service_form_location\.id,/) },
      // Změna odkazované stránky nebo provozovny obnoví i nastavení
      ["site_settings", "pages", "locations"],
    );
    const fields = fetchSingletonMock.mock.lastCall?.[2].fields?.split(",");
    expect(fields).toEqual(expect.arrayContaining(["service_form_location.email", "service_form_location.opening_hours"]));
    expect(settings).toEqual({
      id: 1,
      site_name: "Launchpad",
      logo: "https://cms.example.cz/assets/logo-file",
      logo_inverted: "https://cms.example.cz/assets/logo-inverted-file",
      og_image: null,
      privacy_page: { permalink: "/ochrana-osobnich-udaju", title: "Ochrana osobních údajů" },
      service_form_location: { id: 1, name: "Sídlo" },
    });
  });

  it("neuložené nastavení webu vyhodí MissingSiteSettingsError", async () => {
    fetchSingletonMock.mockResolvedValue(null);

    await expect(getSiteSettings()).rejects.toBeInstanceOf(MissingSiteSettingsError);
    await expect(getSiteSettings()).rejects.toThrow("make cms-seed");
  });
});
