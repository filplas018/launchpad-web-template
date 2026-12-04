// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REVEAL_ACTIVE_ATTRIBUTE, REVEALED_ATTRIBUTE, useScrollReveal } from "./useScrollReveal";

// jsdom nemá IntersectionObserver – zástupce si pamatuje sledované prvky a zpětné volání
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly observed = new Set<Element>();
  disconnected = false;

  constructor(readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(element: Element) {
    this.observed.add(element);
  }

  unobserve(element: Element) {
    this.observed.delete(element);
  }

  disconnect() {
    this.disconnected = true;
  }

  fire(element: Element, isIntersecting: boolean, top: number) {
    const entry = { target: element, isIntersecting, boundingClientRect: { top } } as unknown as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

const observer = () => FakeIntersectionObserver.instances.at(-1) as FakeIntersectionObserver;

function addElement(html: string): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const element = wrapper.firstElementChild as HTMLElement;
  document.body.append(element);
  return element;
}

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  document.documentElement.classList.add("reveal-ready");
});

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.className = "";
  document.documentElement.removeAttribute(REVEAL_ACTIVE_ATTRIBUTE);
});

describe("useScrollReveal", () => {
  it("bez třídy reveal-ready (bez JS při načtení, „omezit pohyb“) nic nesleduje", () => {
    document.documentElement.classList.remove("reveal-ready");
    addElement("<p data-reveal>Text</p>");

    renderHook(() => useScrollReveal());

    expect(FakeIntersectionObserver.instances).toHaveLength(0);
    expect(document.documentElement).not.toHaveAttribute(REVEAL_ACTIVE_ATTRIBUTE);
  });

  it("sleduje prvky data-reveal (kromě už odkrytých) a ohlásí, že běží", () => {
    const hidden = addElement("<p data-reveal>Skrytý</p>");
    const revealed = addElement(`<p data-reveal ${REVEALED_ATTRIBUTE}>Odkrytý</p>`);
    addElement("<p>Bez animace</p>");

    renderHook(() => useScrollReveal());

    expect([...observer().observed]).toEqual([hidden]);
    expect(revealed).toHaveAttribute(REVEALED_ATTRIBUTE);
    expect(document.documentElement).toHaveAttribute(REVEAL_ACTIVE_ATTRIBUTE);
  });

  it("prvek v obrazovce odkryje a přestane sledovat; prvek pod obrazovkou nechá skrytý", () => {
    const visible = addElement("<p data-reveal>Viditelný</p>");
    const below = addElement("<p data-reveal>Níž</p>");
    renderHook(() => useScrollReveal());

    observer().fire(visible, true, 200);
    observer().fire(below, false, 1500);

    expect(visible).toHaveAttribute(REVEALED_ATTRIBUTE);
    expect(below).not.toHaveAttribute(REVEALED_ATTRIBUTE);
    expect([...observer().observed]).toEqual([below]);
  });

  it("prvek, který zůstal nad obrazovkou (skok na kotvu, rychlý scroll), odkryje taky", () => {
    const above = addElement("<p data-reveal>Nahoře</p>");
    renderHook(() => useScrollReveal());

    observer().fire(above, false, -300);

    expect(above).toHaveAttribute(REVEALED_ATTRIBUTE);
  });

  it("začne sledovat i obsah přidaný později (navigace mezi stránkami)", async () => {
    renderHook(() => useScrollReveal());

    document.body.append(document.createTextNode("text bez prvku se přeskočí"));
    const direct = addElement("<p data-reveal>Nový</p>");
    const container = addElement("<section><h2 data-reveal>Vnořený</h2></section>");
    await vi.waitFor(() => expect(observer().observed.size).toBe(2));

    expect([...observer().observed]).toEqual([direct, container.querySelector("h2")]);
  });

  it("po odpojení přestane sledovat", async () => {
    const { unmount } = renderHook(() => useScrollReveal());

    unmount();
    addElement("<p data-reveal>Po odpojení</p>");
    await Promise.resolve();

    expect(observer().disconnected).toBe(true);
    expect(observer().observed.size).toBe(0);
  });
});
