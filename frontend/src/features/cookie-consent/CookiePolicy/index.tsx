import { Container } from "@/components/Container";
import { DISMISSAL_STORAGE_KEY } from "@/features/promo-banner/dismissal";

import { CookieSettingsButton } from "../CookieSettingsButton";
import { CONSENT_STORAGE_KEY } from "../consent";

type Props = {
  /** Web má GTM (runtime proměnná GTM_ID) → ukládá se jen se souhlasem z lišty. */
  gtmEnabled: boolean;
};

// Uložení volby v liště a cookies značek Google, které lišta povoluje (kategorie a doby jako v liště,
// mazání po odvolání v gtag.ts). Jiný poskytovatel v GTM = doplnit sem, do lišty i do TRACKING_COOKIE.
const COOKIES = [
  {
    name: `${CONSENT_STORAGE_KEY} (localStorage)`,
    provider: "tento web",
    purpose: "Uložení vaší volby v cookie liště (nezbytné, bez souhlasu)",
    duration: "12 měsíců",
  },
  {
    name: `${DISMISSAL_STORAGE_KEY} (localStorage)`,
    provider: "tento web",
    purpose: "Zapamatování zavřeného banneru, aby se znovu neukazoval (nezbytné, bez souhlasu)",
    duration: "podle banneru, obvykle dny",
  },
  {
    name: "_ga, _ga_<ID>",
    provider: "Google (Google Analytics)",
    purpose: "Statistiky návštěvnosti – jen se souhlasem s Analytikou",
    duration: "2 roky",
  },
  {
    name: "_gcl_au",
    provider: "Google (Google Ads)",
    purpose: "Měření úspěšnosti reklam – jen se souhlasem s Marketingem",
    duration: "90 dní",
  },
] as const;

// Sekce Cookies na stránce Ochrana osobních údajů (Nastavení webu). Řídí ji kód, ne text v CMS: podle
// GTM_ID vždy odpovídá tomu, co web skutečně ukládá, i když se měření zapne nebo vypne až po spuštění.
// Navazuje na textový blok stránky (bílé pozadí), proto bez horního odsazení.
export function CookiePolicy({ gtmEnabled }: Props) {
  return (
    <section className="bg-white pb-20 text-ink md:pb-28">
      <Container className="max-w-4xl">
        <div className="prose-content text-lg text-ink/80">
          <h2>Cookies</h2>
          {gtmEnabled ? (
            <>
              <p>
                Cookies a podobná úložiště, která web nepotřebuje ke svému provozu, používáme jen s vaším souhlasem
                (§ 89 odst. 3 zákona o elektronických komunikacích, čl. 6 odst. 1 písm. a) GDPR). Souhlas dáváte
                v liště při první návštěvě zvlášť pro Analytiku a Marketing; dokud nesouhlasíte, nástroje Google se
                vůbec nenačtou. Fotky a písma se načítají z našeho serveru, mapa se otevře až po kliknutí na odkaz.
              </p>
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Název</th>
                      <th>Poskytovatel</th>
                      <th>Účel</th>
                      <th>Platnost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COOKIES.map((cookie) => (
                      <tr key={cookie.name}>
                        <td>
                          <code>{cookie.name}</code>
                        </td>
                        <td>{cookie.provider}</td>
                        <td>{cookie.purpose}</td>
                        <td>{cookie.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Měřicí a reklamní nástroje spouštíme přes Google Tag Manager. Údaje o návštěvě zpracovává Google
                Ireland Limited a může je předávat společnosti Google LLC do USA; Google LLC je certifikovaná
                v rámci EU-US Data Privacy Framework. Podrobnosti:{" "}
                <a href="https://policies.google.com/technologies/cookies?hl=cs">Jak Google používá cookies</a>.
              </p>
              <p>
                Souhlas můžete kdykoliv změnit nebo odvolat přes <CookieSettingsButton /> (odkaz je i v patičce).
                Po odvolání se uložené cookies Google smažou; zpracování před odvoláním tím nepřestává být zákonné.
              </p>
            </>
          ) : (
            <p>
              Web nepoužívá analytické ani reklamní cookies a neukládá do vašeho prohlížeče nic, k čemu by
              potřeboval souhlas. Zavřete-li banner, prohlížeč si to zapamatuje (localStorage{" "}
              <code>{DISMISSAL_STORAGE_KEY}</code>), aby se znovu neukazoval. Fotky a písma se načítají z našeho
              serveru, mapa se otevře až po kliknutí na odkaz.
            </p>
          )}
        </div>
      </Container>
    </section>
  );
}
