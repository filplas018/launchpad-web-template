import { type ConsentChoice, DENIED_ALL, toConsentState } from "./consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const GTM_SCRIPT_ID = "gtm-script";

// gtag() z oficiálního snippetu: GTM zpracuje příkazy jen jako objekt `arguments`, ne jako pole.
function gtag(..._args: unknown[]): void {
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- GTM vyžaduje právě objekt arguments
  window.dataLayer.push(arguments);
}

// Výchozí stav Consent Mode v2 (basic): vše zamítnuto, dokud uživatel nerozhodne.
export function setDefaultConsent(): void {
  gtag("consent", "default", toConsentState(DENIED_ALL));
}

export function updateConsent(choice: ConsentChoice): void {
  gtag("consent", "update", toConsentState(choice));
}

// Režim basic: GTM se načte až po udělení souhlasu, před ním Google nedostane ani anonymní ping.
export function loadGtm(gtmId: string): void {
  if (document.getElementById(GTM_SCRIPT_ID)) {
    return;
  }
  window.dataLayer ??= [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.id = GTM_SCRIPT_ID;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  document.head.appendChild(script);
}

// Cookies značek Google (Analytics: _ga, _ga_<ID>, _gid, _gat…; Ads: _gcl_au, _gcl_aw, _gac_…)
const TRACKING_COOKIE = /^(_ga|_gid|_gat|_gcl_|_gac_)/;

// Po odvolání souhlasu smaže cookies, které značky Google stihly uložit. Google je ukládá na doménu
// druhého řádu (.example.cz), proto se maže na hostiteli i na všech nadřazených doménách.
export function deleteTrackingCookies(): void {
  const labels = location.hostname.split(".");
  const domains = labels.slice(0, -1).map((_, index) => labels.slice(index).join("."));
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.trim().replace(/=.*$/s, "");
    if (!TRACKING_COOKIE.test(name)) {
      continue;
    }
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
    }
  }
}
