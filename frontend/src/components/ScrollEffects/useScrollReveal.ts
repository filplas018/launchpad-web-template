"use client";

import { useEffect } from "react";

const SELECTOR = "[data-reveal]";
export const REVEALED_ATTRIBUTE = "data-revealed";
/** Atribut na <html>: skript sledování běží – pojistka v layoutu pak prvky neodkryje natvrdo. */
export const REVEAL_ACTIVE_ATTRIBUTE = "data-reveal-active";

// Odkryje prvky `data-reveal`, jakmile vjedou do obrazovky. Skrývá je třída `reveal-ready` na <html>,
// kterou nastaví inline skript v layoutu ještě před prvním vykreslením (bez JS je obsah vidět).
// Prvek nad horním okrajem (skok na kotvu, rychlý scroll, návrat zpět) se odkryje taky – nad čtenářem
// nikdy nezůstane prázdné místo.
export function useScrollReveal(): void {
  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("reveal-ready")) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            entry.target.setAttribute(REVEALED_ATTRIBUTE, "");
            observer.unobserve(entry.target);
          }
        }
      },
      // Odkrýt kousek před tím, než prvek doopravdy vjede – animace dobíhá už ve viditelné části
      { rootMargin: "0px 0px -5% 0px" },
    );
    const observeWithin = (scope: ParentNode) => {
      for (const element of scope.querySelectorAll(`${SELECTOR}:not([${REVEALED_ATTRIBUTE}])`)) {
        observer.observe(element);
      }
    };

    observeWithin(document);
    // Obsah přidaný po navigaci mezi stránkami (App Router mění jen část stromu)
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) {
            if (node.matches(SELECTOR)) {
              observer.observe(node);
            }
            observeWithin(node);
          }
        }
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    html.setAttribute(REVEAL_ACTIVE_ATTRIBUTE, "");

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, []);
}
