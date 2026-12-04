// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { loadTurnstile, type TurnstileApi, type TurnstileRenderOptions } from "./turnstile";
import { TOKEN_TIMEOUT_MS, useTurnstile } from "./useTurnstile";

vi.mock("./turnstile", () => ({ loadTurnstile: vi.fn() }));

const SITE_KEY = "0x4AAAAAAA-test";

// Falešné API Turnstile: zapamatuje si options posledního widgetu, testy z nich volají callbacky
function fakeApi() {
  let options: TurnstileRenderOptions | undefined;
  const api = {
    render: vi.fn((_container: HTMLElement, renderOptions: TurnstileRenderOptions) => {
      options = renderOptions;
      return "widget-1";
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  } satisfies TurnstileApi;
  return { api, widget: () => options as TurnstileRenderOptions };
}

function renderTurnstile(siteKey: string | null = SITE_KEY) {
  const container = document.createElement("div");
  const hook = renderHook(() => {
    const turnstile = useTurnstile(siteKey);
    turnstile.containerRef.current = container;
    return turnstile;
  });
  return { ...hook, container };
}

// Vyřídí čekající promise (načtení skriptu → render widgetu)
const flush = () => act(async () => {});

describe("useTurnstile", () => {
  beforeEach(() => {
    vi.mocked(loadTurnstile).mockReset();
  });

  it("bez klíče je ochrana vypnutá: prázdný token a skript se nenačítá", async () => {
    const { result } = renderTurnstile(null);

    act(() => result.current.activate());

    await expect(result.current.getToken()).resolves.toBe("");
    expect(loadTurnstile).not.toHaveBeenCalled();
  });

  it("první aktivace vykreslí widget s klíčem do kontejneru, další už nic nenačítá", async () => {
    const { api } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result, container } = renderTurnstile();

    act(() => result.current.activate());
    act(() => result.current.activate());
    await flush();

    expect(loadTurnstile).toHaveBeenCalledOnce();
    expect(api.render).toHaveBeenCalledExactlyOnceWith(
      container,
      expect.objectContaining({ sitekey: SITE_KEY, language: "cs", appearance: "interaction-only" }),
    );
  });

  it("getToken počká na token z widgetu; hotový token vrátí hned", async () => {
    const { api, widget } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result } = renderTurnstile();

    const pending = result.current.getToken();
    await flush();
    act(() => widget().callback("token-1"));

    await expect(pending).resolves.toBe("token-1");
    await expect(result.current.getToken()).resolves.toBe("token-1");
  });

  it("prošlý token se nepoužije – getToken čeká na obnovený", async () => {
    const { api, widget } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result } = renderTurnstile();
    act(() => result.current.activate());
    await flush();
    act(() => widget().callback("token-1"));

    act(() => widget()["expired-callback"]());
    const pending = result.current.getToken();
    act(() => widget().callback("token-2"));

    await expect(pending).resolves.toBe("token-2");
  });

  it("chyba widgetu ukončí čekání s null", async () => {
    const { api, widget } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result } = renderTurnstile();

    const pending = result.current.getToken();
    await flush();
    act(() => widget()["error-callback"]());

    await expect(pending).resolves.toBeNull();
  });

  it("nenačtený skript ukončí čekání s null a další pokus ho načte znovu", async () => {
    vi.mocked(loadTurnstile).mockRejectedValueOnce(new Error("offline"));
    const { result } = renderTurnstile();

    await expect(result.current.getToken()).resolves.toBeNull();
    const { api } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    act(() => result.current.activate());
    await flush();

    expect(loadTurnstile).toHaveBeenCalledTimes(2);
    expect(api.render).toHaveBeenCalledOnce();
  });

  it("bez tokenu do limitu vrátí getToken null", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(loadTurnstile).mockReturnValue(new Promise(() => {}));
      const { result } = renderTurnstile();

      const pending = result.current.getToken();
      vi.advanceTimersByTime(TOKEN_TIMEOUT_MS);

      await expect(pending).resolves.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reset zahodí použitý token a vyžádá nový", async () => {
    const { api, widget } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result } = renderTurnstile();
    act(() => result.current.activate());
    await flush();
    act(() => widget().callback("token-1"));

    act(() => result.current.reset());
    const pending = result.current.getToken();
    act(() => widget().callback("token-2"));

    expect(api.reset).toHaveBeenCalledExactlyOnceWith("widget-1");
    await expect(pending).resolves.toBe("token-2");
  });

  it("odpojení formuláře widget odstraní", async () => {
    const { api } = fakeApi();
    vi.mocked(loadTurnstile).mockResolvedValue(api);
    const { result, unmount } = renderTurnstile();
    act(() => result.current.activate());
    await flush();

    unmount();

    expect(api.remove).toHaveBeenCalledExactlyOnceWith("widget-1");
  });

  it("formulář odpojený před načtením skriptu widget nevykreslí", async () => {
    const { api } = fakeApi();
    let finishLoading: (value: TurnstileApi) => void = () => {};
    vi.mocked(loadTurnstile).mockReturnValue(
      new Promise((resolve) => {
        finishLoading = resolve;
      }),
    );
    const hook = renderHook(() => useTurnstile(SITE_KEY));
    act(() => hook.result.current.activate());

    hook.unmount();
    finishLoading(api);
    await flush();

    expect(api.render).not.toHaveBeenCalled();
    expect(api.remove).not.toHaveBeenCalled();
  });
});
