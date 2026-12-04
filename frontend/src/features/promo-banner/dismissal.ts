// Zavřený banner si prohlížeč pamatuje v localStorage: ID banneru a do kdy ho znovu neukazovat.
// Zapamatování volby, kterou návštěvník sám udělal, nepotřebuje souhlas (§ 89 odst. 3 ZEK, nezbytné
// pro službu, o kterou požádal) – sekce Cookies na stránce o ochraně údajů ho přesto uvádí.
export const DISMISSAL_STORAGE_KEY = "promo-banner";
// localStorage v aktuální záložce událost `storage` nevyvolá – zavření oznamujeme vlastní událostí
export const DISMISSAL_CHANGE_EVENT = "promo-banner:change";

const DAY_MS = 24 * 60 * 60 * 1000;

type StoredDismissal = { id: number; until: string };

/** Zavřel návštěvník tento banner a doba skrytí ještě neuplynula? Jiný banner (nová kampaň) se ukáže. */
export function isDismissed(raw: string | null, bannerId: number, now: Date): boolean {
  let stored: Partial<StoredDismissal> | null;
  try {
    stored = JSON.parse(raw ?? "null") as Partial<StoredDismissal> | null;
  } catch {
    return false;
  }
  // Neplatné datum (NaN) neprojde porovnáním → banner se ukáže
  return stored?.id === bannerId && now.getTime() < Date.parse(stored.until ?? "");
}

export function serializeDismissal(bannerId: number, days: number, now: Date): string {
  const stored: StoredDismissal = { id: bannerId, until: new Date(now.getTime() + days * DAY_MS).toISOString() };
  return JSON.stringify(stored);
}
