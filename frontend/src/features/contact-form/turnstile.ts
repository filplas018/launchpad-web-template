// Cloudflare Turnstile (ochrana formulářů proti botům, README kap. 1). Skript se načítá až při
// první interakci s formulářem (useTurnstile) – návštěvník, který formulář nevyplňuje, Cloudflare
// nekontaktuje. `render=explicit`: widget vykreslí useTurnstile do svého kontejneru.
export const TURNSTILE_SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export type TurnstileRenderOptions = {
  sitekey: string;
  language: string;
  /** Widget je vidět jen ve chvíli, kdy Cloudflare potřebuje interakci (jinak ověří neviditelně). */
  appearance: "always" | "execute" | "interaction-only";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
};

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

/** Načte skript Turnstile jednou pro celou stránku (víc formulářů sdílí jedno načtení). */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    const fail = () => {
      // Další pokus (nové odeslání formuláře) skript načte znovu
      loading = null;
      script.remove();
      reject(new Error("Skript Cloudflare Turnstile se nepodařilo načíst"));
    };
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}
