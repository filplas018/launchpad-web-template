// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useScrolled } from "./useScrolled";

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });
}

afterEach(() => {
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("useScrolled", () => {
  it("přepne se až po odscrollování víc než o práh a zpět při návratu nahoru", () => {
    const { result } = renderHook(() => useScrolled(24));
    expect(result.current).toBe(false);

    scrollTo(24);
    expect(result.current).toBe(false);

    scrollTo(25);
    expect(result.current).toBe(true);

    scrollTo(0);
    expect(result.current).toBe(false);
  });

  it("stránka otevřená už odscrollovaná je hned odscrollovaná", () => {
    Object.defineProperty(window, "scrollY", { value: 500, configurable: true });

    const { result } = renderHook(() => useScrolled(24));

    expect(result.current).toBe(true);
  });

  it("na serveru vrací vždy false", () => {
    Object.defineProperty(window, "scrollY", { value: 500, configurable: true });
    function Probe() {
      return String(useScrolled(24));
    }

    expect(renderToString(createElement(Probe))).toBe("false");
  });

  it("po odpojení přestane poslouchat scroll", () => {
    const removeListener = vi.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useScrolled(24));

    unmount();

    expect(removeListener).toHaveBeenCalledWith("scroll", expect.any(Function));
  });
});
