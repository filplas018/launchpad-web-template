import { describe, expect, it, vi } from "vitest";

import { resolveRecipient } from "./recipients";

const DIRECTUS = { url: "http://acme_directus:8055", token: "t".repeat(32) };
const FALLBACK = "info@example.cz";

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) {
      throw response;
    }
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("resolveRecipient", () => {
  it("bez provozovny vrátí zálohu a Directus nevolá", async () => {
    const fetchMock = stubFetch(Response.json({}));

    await expect(resolveRecipient(DIRECTUS, null, FALLBACK)).resolves.toBe(FALLBACK);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vrátí e-mail provozovny z Directusu tokenem jen pro čtení (bez cache)", async () => {
    const fetchMock = stubFetch(Response.json({ data: { email: "praha@example.cz" } }));

    await expect(resolveRecipient(DIRECTUS, 7, FALLBACK)).resolves.toBe("praha@example.cz");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${DIRECTUS.url}/items/locations/7?fields=email`,
      expect.objectContaining({ cache: "no-store", headers: { Authorization: `Bearer ${DIRECTUS.token}` } }),
    );
  });

  it.each([
    ["nedostupný Directus", new TypeError("fetch failed"), "connection"],
    ["nepublikovaná provozovna", new Response("", { status: 403 }), "HTTP 403"],
    ["provozovna bez e-mailu", Response.json({ data: { email: null } }), "missing_email"],
    ["neplatný e-mail", Response.json({ data: { email: "praha" } }), "missing_email"],
    ["odpověď není JSON", new Response("<html>"), "missing_email"],
  ])("%s → záloha a v logu jen ID a důvod", async (_, response, reason) => {
    stubFetch(response);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(resolveRecipient(DIRECTUS, 7, FALLBACK)).resolves.toBe(FALLBACK);
    expect(warn).toHaveBeenCalledExactlyOnceWith("contact_recipient_fallback", { location_id: 7, reason });
  });
});
