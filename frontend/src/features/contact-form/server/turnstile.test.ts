import { describe, expect, it, vi } from "vitest";

import { SITEVERIFY_URL, TurnstileUnavailable, verifyTurnstile } from "./turnstile";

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

function sentForm(fetchMock: ReturnType<typeof stubFetch>): URLSearchParams {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe(SITEVERIFY_URL);
  return init.body as URLSearchParams;
}

describe("verifyTurnstile", () => {
  it("bez tokenu odmítne a Cloudflare nevolá", async () => {
    const fetchMock = stubFetch(Response.json({ success: true }));

    await expect(verifyTurnstile("secret", "", "1.1.1.1")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pošle secret, token a IP klienta a vrátí výsledek", async () => {
    const fetchMock = stubFetch(Response.json({ success: true }));

    await expect(verifyTurnstile("secret", "token", "1.1.1.1")).resolves.toBe(true);
    expect(Object.fromEntries(sentForm(fetchMock))).toEqual({ secret: "secret", response: "token", remoteip: "1.1.1.1" });
  });

  it("bez známé IP ji neposílá; odmítnutý token = false", async () => {
    const fetchMock = stubFetch(Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] }));

    await expect(verifyTurnstile("secret", "token", null)).resolves.toBe(false);
    expect(sentForm(fetchMock).has("remoteip")).toBe(false);
  });

  it.each([
    ["výpadek spojení", new TypeError("fetch failed")],
    ["chyba HTTP", new Response("", { status: 500 })],
    ["odpověď není JSON", new Response("<html>")],
    ["odpověď bez success", Response.json({ ok: true })],
    ["chybný secret", Response.json({ success: false, "error-codes": ["invalid-input-secret"] })],
  ])("%s → TurnstileUnavailable", async (_, response) => {
    stubFetch(response);

    await expect(verifyTurnstile("secret", "token", null)).rejects.toBeInstanceOf(TurnstileUnavailable);
  });
});
