"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import {
  CONSENT_CHANGE_EVENT,
  CONSENT_STORAGE_KEY,
  type ConsentChoice,
  DENIED_ALL,
  GRANTED_ALL,
  isRevoked,
  OPEN_SETTINGS_EVENT,
  parseConsent,
  serializeConsent,
} from "./consent";
import { deleteTrackingCookies, loadGtm, setDefaultConsent, updateConsent } from "./gtag";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
  };
}

const readStorage = () => window.localStorage.getItem(CONSENT_STORAGE_KEY);
// Na serveru volba není známá – lišta se vykreslí až v prohlížeči (žádný hydration mismatch)
const readServer = () => undefined;

export function useCookieConsent(gtmId: string) {
  const raw = useSyncExternalStore(subscribe, readStorage, readServer);
  const stored = useMemo(() => (raw === undefined ? null : parseConsent(raw, new Date())), [raw]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [draft, setDraft] = useState<ConsentChoice | null>(null);

  // Výchozí „denied“ musí být v dataLayer dřív než cokoliv od Googlu (efekty běží v pořadí deklarace)
  useEffect(() => {
    setDefaultConsent();
  }, []);

  // Uložená volba se projeví hned – při načtení stránky i po uložení, bez reloadu.
  // Režim basic: GTM se načte, jen pokud uživatel povolil aspoň jednu kategorii.
  useEffect(() => {
    if (!stored) {
      return;
    }
    updateConsent(stored);
    if (stored.analytics || stored.marketing) {
      loadGtm(gtmId);
    }
  }, [stored, gtmId]);

  useEffect(() => {
    const open = () => {
      setDraft(null);
      setShowDetails(true);
      setSettingsOpen(true);
    };
    window.addEventListener(OPEN_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, open);
  }, []);

  const current = draft ?? stored ?? DENIED_ALL;

  function save(choice: ConsentChoice) {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(choice, new Date()));
    // Odvolání: značky dostanou „denied“ hned, uložené cookies Google se smažou a stránka se načte
    // znovu – už spuštěný GTM (i jiné než Google značky v něm) tak přestane běžet.
    if (isRevoked(stored, choice)) {
      updateConsent(choice);
      deleteTrackingCookies();
      location.reload();
      return;
    }
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    setDraft(null);
    setShowDetails(false);
    setSettingsOpen(false);
  }

  return {
    isOpen: raw !== undefined && (stored === null || settingsOpen),
    showDetails,
    draft: current,
    acceptAll: () => save(GRANTED_ALL),
    rejectAll: () => save(DENIED_ALL),
    saveDraft: () => save(current),
    openDetails: () => setShowDetails(true),
    toggle: (category: keyof ConsentChoice) => setDraft({ ...current, [category]: !current[category] }),
  };
}
