"use client";

import { useCallback, useEffect, useRef } from "react";

import { loadTurnstile, type TurnstileApi } from "./turnstile";

// Jak dlouho odeslání formuláře čeká na token (načtení skriptu + neviditelné ověření, případně
// zaškrtnutí políčka). Pak formulář ukáže chybu ověření a odeslání jde zopakovat.
export const TOKEN_TIMEOUT_MS = 30_000;

type Waiter = (token: string | null) => void;

/**
 * Widget Cloudflare Turnstile pro jeden formulář. Bez `siteKey` je ochrana vypnutá a `getToken`
 * vrací prázdný token. `activate` (první focus ve formuláři) načte skript a vykreslí widget,
 * `getToken` počká na token (null = ověření selhalo), `reset` vyžádá nový token – každý token
 * platí jen pro jedno odeslání.
 */
export function useTurnstile(siteKey: string | null) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<{ api: TurnstileApi; id: string } | null>(null);
  const startedRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const waitersRef = useRef<Waiter[]>([]);

  const settle = useCallback((token: string | null) => {
    tokenRef.current = token;
    const waiters = waitersRef.current;
    waitersRef.current = [];
    for (const waiter of waiters) {
      waiter(token);
    }
  }, []);

  const activate = useCallback(() => {
    if (!siteKey || startedRef.current) {
      return;
    }
    startedRef.current = true;
    loadTurnstile().then(
      (api) => {
        // Formulář mezitím zmizel ze stránky
        if (!containerRef.current) {
          return;
        }
        const id = api.render(containerRef.current, {
          sitekey: siteKey,
          language: "cs",
          appearance: "interaction-only",
          callback: settle,
          // Prošlý token Turnstile sám obnoví; do té doby odeslání čeká na nový
          "expired-callback": () => {
            tokenRef.current = null;
          },
          "error-callback": () => settle(null),
        });
        widgetRef.current = { api, id };
      },
      () => {
        startedRef.current = false;
        settle(null);
      },
    );
  }, [siteKey, settle]);

  const getToken = useCallback((): Promise<string | null> => {
    if (!siteKey) {
      return Promise.resolve("");
    }
    if (tokenRef.current) {
      return Promise.resolve(tokenRef.current);
    }
    // new Promise místo Promise.withResolvers: formulář musí fungovat i ve starších Safari (< 17.4)
    const pending = new Promise<string | null>((resolve) => {
      const waiter: Waiter = (token) => {
        clearTimeout(timer);
        resolve(token);
      };
      const timer = setTimeout(() => {
        waitersRef.current = waitersRef.current.filter((item) => item !== waiter);
        resolve(null);
      }, TOKEN_TIMEOUT_MS);
      waitersRef.current.push(waiter);
    });
    activate();
    return pending;
  }, [siteKey, activate]);

  const reset = useCallback(() => {
    tokenRef.current = null;
    if (widgetRef.current) {
      widgetRef.current.api.reset(widgetRef.current.id);
    }
  }, []);

  useEffect(
    () => () => {
      if (widgetRef.current) {
        widgetRef.current.api.remove(widgetRef.current.id);
        widgetRef.current = null;
      }
    },
    [],
  );

  return { containerRef, activate, getToken, reset };
}
