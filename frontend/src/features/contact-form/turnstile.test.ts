// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TurnstileApi } from "./turnstile";

const api: TurnstileApi = { render: vi.fn(), reset: vi.fn(), remove: vi.fn() };

// Modul drží sdílené načítání skriptu – každý test dostane čerstvou kopii
async function freshLoader() {
  vi.resetModules();
  return import("./turnstile");
}

function scripts(): HTMLScriptElement[] {
  return Array.from(document.head.querySelectorAll("script"));
}

describe("loadTurnstile", () => {
  beforeEach(() => {
    delete window.turnstile;
  });

  afterEach(() => {
    for (const script of scripts()) {
      script.remove();
    }
    delete window.turnstile;
  });

  it("vloží skript Cloudflare jednou i pro víc formulářů a vrátí jeho API", async () => {
    const { loadTurnstile, TURNSTILE_SCRIPT_URL } = await freshLoader();

    const first = loadTurnstile();
    const second = loadTurnstile();
    window.turnstile = api;
    scripts()[0]?.dispatchEvent(new Event("load"));

    await expect(first).resolves.toBe(api);
    await expect(second).resolves.toBe(api);
    expect(scripts().map((script) => script.src)).toEqual([TURNSTILE_SCRIPT_URL]);
  });

  it("už načtené API vrátí bez dalšího skriptu", async () => {
    const { loadTurnstile } = await freshLoader();
    window.turnstile = api;

    await expect(loadTurnstile()).resolves.toBe(api);
    expect(scripts()).toEqual([]);
  });

  it.each([
    ["chyba sítě", () => scripts()[0]?.dispatchEvent(new Event("error"))],
    ["skript bez API", () => scripts()[0]?.dispatchEvent(new Event("load"))],
  ])("%s: odmítne, skript odstraní a další pokus ho načte znovu", async (_case, fail) => {
    const { loadTurnstile } = await freshLoader();

    const failed = loadTurnstile();
    fail();

    await expect(failed).rejects.toThrow("Turnstile");
    expect(scripts()).toEqual([]);
    const retry = loadTurnstile();
    expect(scripts()).toHaveLength(1);
    window.turnstile = api;
    scripts()[0]?.dispatchEvent(new Event("load"));
    await expect(retry).resolves.toBe(api);
  });
});
