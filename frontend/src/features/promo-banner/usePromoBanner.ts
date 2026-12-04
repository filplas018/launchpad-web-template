"use client";

import { useLenis } from "lenis/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { CONSENT_CHANGE_EVENT, CONSENT_STORAGE_KEY, parseConsent } from "../cookie-consent/consent";
import { DISMISSAL_CHANGE_EVENT, DISMISSAL_STORAGE_KEY, isDismissed, serializeDismissal } from "./dismissal";

type Options = {
  bannerId: number;
  /** Sekundy od načtení stránky (u webu s cookie lištou od volby v liště). */
  delaySeconds: number;
  /** Na kolik dní se banner po zavření skryje. */
  dismissDays: number;
  /** Web má cookie lištu (GTM) – banner počká, až v ní návštěvník rozhodne. */
  waitForConsent: boolean;
};

const EVENTS = ["storage", CONSENT_CHANGE_EVENT, DISMISSAL_CHANGE_EVENT];

function subscribe(onChange: () => void): () => void {
  for (const event of EVENTS) {
    window.addEventListener(event, onChange);
  }
  return () => {
    for (const event of EVENTS) {
      window.removeEventListener(event, onChange);
    }
  };
}

// Na serveru zavření ani souhlas známé nejsou – banner se otevře až v prohlížeči
const readServer = () => false;

export function usePromoBanner({ bannerId, delaySeconds, dismissDays, waitForConsent }: Options) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lenis = useLenis();
  const ready = useSyncExternalStore(
    subscribe,
    () => {
      const now = new Date();
      if (isDismissed(window.localStorage.getItem(DISMISSAL_STORAGE_KEY), bannerId, now)) {
        return false;
      }
      // Dvě překryvné vrstvy naráz by se přetahovaly o pozornost – nejdřív cookie lišta
      return !waitForConsent || parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), now) !== null;
    },
    readServer,
  );
  const [delayElapsed, setDelayElapsed] = useState(false);
  const isOpen = ready && delayElapsed;

  useEffect(() => {
    if (!ready) {
      return;
    }
    const timer = window.setTimeout(() => setDelayElapsed(true), delaySeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [ready, delaySeconds]);

  // Modální <dialog>: prohlížeč zatmaví pozadí (::backdrop), zbytek stránky je neaktivní a fokus zůstane
  // v banneru. Zavírá se jen přes dismiss() – zavření dialogu doběhne animací v CSS.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) {
      return;
    }
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  // Plynulé scrollování (Lenis) by kolečkem posouvalo stránku pod bannerem
  useEffect(() => {
    if (!isOpen || !lenis) {
      return;
    }
    lenis.stop();
    return () => lenis.start();
  }, [isOpen, lenis]);

  function dismiss() {
    window.localStorage.setItem(DISMISSAL_STORAGE_KEY, serializeDismissal(bannerId, dismissDays, new Date()));
    window.dispatchEvent(new Event(DISMISSAL_CHANGE_EVENT));
  }

  return { dialogRef, isOpen, dismiss };
}
