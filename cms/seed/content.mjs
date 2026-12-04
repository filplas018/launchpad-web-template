// Ukázkový obsah šablony (cms/seed/seed.mjs ho nahraje do prázdného Directusu). Firma „Launchpad“
// je vymyšlená – nový web ze šablony tady přepíše texty, fotky v images/ a provozovny na své
// (nebo obsah po prvním nahrání upraví v administraci; tento soubor se pak už nepoužije).
// "@klíč" = obrázek cms/seed/images/<klíč>.(jpg|svg), seed ho nahraje a nahradí ID souboru.
// "#locations:<název>" / "#pages:<adresa>" = ID už vytvořené provozovny / stránky (vazba M2O).
// Kolekce se vytváří v pořadí tohoto souboru – odkazovaná kolekce musí být výš.

const HQ = "#locations:Kancelář Praha";

const LEGAL_TEXT =
  "Launchpad s.r.o., Ukázková 1, 110 00 Praha 1 · IČ: 12345678 · DIČ: CZ12345678 · " +
  "Zapsáno v obchodním rejstříku vedeném Městským soudem v Praze, oddíl C, vložka 000000.";

// Blok stránky: { collection: "block_…", item: { pole bloku } }
const block = (collection, item) => ({ collection, item });

export const singletons = {
  site_settings: {
    site_name: "Launchpad",
    tagline: "Ukázkový web ze šablony",
    logo: "@logo",
    logo_inverted: "@logo-inverted",
    seo_description:
      "Konzultace, návrh, realizace a podpora pro malé firmy, organizace i jednotlivce. Ukázkový web šablony Launchpad.",
    og_image: "@hero-home",
    header_cta_label: "Napište nám",
    header_cta_url: "/kontakt#formular",
    footer_text: "Pomáháme malým firmám a organizacím s projekty od prvního nápadu po dlouhodobou podporu.",
    legal_text: LEGAL_TEXT,
    privacy_page: "#pages:/ochrana-osobnich-udaju",
    service_cta_label: "Mám zájem",
    service_highlights_title: "Co zahrnuje",
    service_other_eyebrow: "Další služby",
    service_other_title: "Mohlo by se vám hodit",
    service_form_eyebrow: "Co dál?",
    service_form_title: "Napište nám",
    service_form_text:
      "Popište, co potřebujete – klidně jen pár vět. Ozveme se obvykle do druhého pracovního dne.",
    service_form_location: HQ,
  },
};

export const collections = {
  locations: [
    {
      sort: 1,
      name: "Kancelář Praha",
      street: "Ukázková 1",
      city: "110 00 Praha 1",
      map_url: "https://mapy.cz/zakladni?q=Praha",
      phone: "+420 123 456 789",
      email: "info@example.com",
      opening_hours: [
        { days: "Pondělí – pátek", hours: "9:00 – 17:00" },
        { days: "Sobota – neděle", hours: "zavřeno" },
      ],
      note: "Schůzku mimo otevírací dobu rádi domluvíme.",
      cta_title: "Chcete se potkat?",
      cta_text: "Napište nám, co řešíte, a domluvíme schůzku v kanceláři nebo online.",
      cta_label: "Napsat zprávu",
      cta_url: "/kontakt#formular",
    },
    {
      sort: 2,
      name: "Pobočka Brno",
      street: "Vzorová 2",
      city: "602 00 Brno",
      map_url: "https://mapy.cz/zakladni?q=Brno",
      phone: "+420 987 654 321",
      email: "brno@example.com",
      opening_hours: [
        { days: "Pondělí – čtvrtek", hours: "9:00 – 16:00" },
        { days: "Pátek", hours: "po domluvě" },
      ],
      note: null,
      cta_title: null,
      cta_text: null,
      cta_label: null,
      cta_url: null,
    },
  ],

  services: [
    {
      sort: 1,
      status: "published",
      title: "Konzultace",
      slug: "konzultace",
      icon: "messages-square",
      summary: "Projdeme s vámi cíle, možnosti a rozpočet a navrhneme, kudy se vydat.",
      image: "@service-consulting",
      intro: "Dobrý projekt začíná dobrou otázkou. Na konzultaci zjistíme, co opravdu potřebujete.",
      content: [
        "## Jak konzultace probíhá",
        "",
        "Sejdeme se v kanceláři nebo online. Probereme, co vás trápí, co už máte a čeho chcete dosáhnout. " +
          "Do týdne dostanete shrnutí s doporučeným postupem a odhadem ceny.",
        "",
        "## Pro koho je",
        "",
        "- pro firmy, které stojí před větší změnou",
        "- pro organizace, které potřebují nezávislý pohled",
        "- pro každého, kdo neví, kde začít",
      ].join("\n"),
      highlights: [{ text: "Úvodní schůzka zdarma" }, { text: "Písemné shrnutí a doporučení" }, { text: "Odhad ceny a termínů" }],
      seo_description: "Konzultace projektu: cíle, možnosti, rozpočet a doporučený postup.",
    },
    {
      sort: 2,
      status: "published",
      title: "Návrh",
      slug: "navrh",
      icon: "pen-tool",
      summary: "Z nápadu uděláme konkrétní plán – s náčrty, rozpočtem a harmonogramem.",
      image: "@service-design",
      intro: "Návrh převede nápad do podoby, kterou můžete ukázat, ocenit a schválit.",
      content: [
        "## Co dostanete",
        "",
        "Přehledný návrh řešení s náčrty, rozdělením do etap a cenou za každou z nich. " +
          "Víte přesně, co vás čeká, ještě než se začne pracovat.",
      ].join("\n"),
      highlights: [{ text: "Náčrty a varianty řešení" }, { text: "Rozpočet po etapách" }, { text: "Harmonogram" }],
      seo_description: "Návrh řešení s náčrty, rozpočtem a harmonogramem.",
    },
    {
      sort: 3,
      status: "published",
      title: "Realizace",
      slug: "realizace",
      icon: "rocket",
      summary: "Schválený návrh dotáhneme do konce – v domluveném termínu a rozpočtu.",
      image: "@service-implementation",
      intro: "Realizaci vede jeden člověk, který o projektu ví všechno a průběžně vás informuje.",
      content: [
        "## Bez překvapení",
        "",
        "Pracujeme po etapách. Po každé etapě uvidíte výsledek a rozhodnete, jestli pokračovat. " +
          "Změny řešíme hned, ne až na konci.",
      ].join("\n"),
      highlights: [{ text: "Jeden kontakt po celou dobu" }, { text: "Předání po etapách" }, { text: "Dokumentace k výsledku" }],
      seo_description: "Realizace projektu po etapách, v termínu a rozpočtu.",
    },
    {
      sort: 4,
      status: "published",
      title: "Podpora",
      slug: "podpora",
      icon: "headset",
      summary: "Po předání nezmizíme – pomůžeme s provozem, úpravami i dalším rozvojem.",
      image: "@service-support",
      intro: "Projekt předáním nekončí. Zůstáváme po ruce, když je potřeba něco upravit nebo vyřešit.",
      content: [
        "## Jak podpora funguje",
        "",
        "Napíšete nebo zavoláte, my se ozveme do jednoho pracovního dne. Drobné úpravy děláme průběžně, " +
          "větší změny naplánujeme a předem oceníme.",
      ].join("\n"),
      highlights: [{ text: "Odpověď do jednoho pracovního dne" }, { text: "Pravidelná kontrola" }, { text: "Plánování dalšího rozvoje" }],
      seo_description: "Podpora po předání projektu: provoz, úpravy a další rozvoj.",
    },
  ],

  pages: [
    {
      sort: 1,
      status: "published",
      title: "Úvod",
      permalink: "/",
      seo_title: null,
      seo_description: null,
      blocks: [
        block("block_hero", {
          title: "Od nápadu k hotovému projektu",
          text: "Konzultace, návrh, realizace a podpora pro malé firmy, organizace i jednotlivce – všechno od jednoho týmu.",
          image: "@hero-home",
          size: "full",
          buttons: [
            { label: "Naše služby", url: "/sluzby", variant: "primary" },
            { label: "Kontakt", url: "/kontakt", variant: "outline" },
          ],
        }),
        block("block_stats", {
          eyebrow: "Kdo jsme",
          title: "Malý tým, který dotahuje věci do konce",
          text:
            "Launchpad je vymyšlená firma, na které šablona ukazuje, co všechno se dá v administraci nastavit. " +
            "Každý text, fotka, stránka i položka menu na tomto webu se mění v Directusu.",
          button_label: "Kontaktujte nás",
          button_url: "/kontakt",
          stats: [
            { value: "4", label: "služby od konzultace po podporu" },
            { value: "2", label: "kanceláře – Praha a Brno" },
            { value: "1", label: "kontakt po celou dobu projektu" },
          ],
        }),
        block("block_services", {
          eyebrow: "Co děláme",
          title: "Služby",
          text: "Vyberte si, s čím potřebujete pomoct – nebo nám napište a poradíme.",
          background: "white",
        }),
        block("block_tiles", {
          eyebrow: "Pro koho pracujeme",
          title: "Malé i velké projekty",
          text: "Každý klient má jiné potřeby – přizpůsobíme se.",
          variant: "overlay",
          background: "dark",
          tiles: [
            { sort: 1, title: "Jednotlivci", text: "Osobní projekty a nápady, které chcete dotáhnout.", image: "@tile-individuals" },
            { sort: 2, title: "Malé firmy", text: "Obchody, kavárny a řemesla, kterým chybí čas i kapacity.", image: "@tile-small-business" },
            { sort: 3, title: "Firmy", text: "Projekty s více lidmi, termíny a schvalováním.", image: "@tile-companies" },
            { sort: 4, title: "Veřejná správa", text: "Obce a organizace s pravidly pro zakázky.", image: "@tile-public" },
          ],
        }),
        block("block_image_text", {
          eyebrow: "Spolupráce",
          title: "Nejdřív posloucháme, pak navrhujeme",
          text:
            "Každý projekt začíná rozhovorem. Zjistíme, co potřebujete, a teprve potom navrhneme řešení, " +
            "které dává smysl pro vás i váš rozpočet.",
          image: "@teaser",
          image_position: "left",
          background: "surface",
          button_label: "Jak pracujeme",
          button_url: "/sluzby",
        }),
        block("block_cta", {
          title: "Máte projekt, se kterým potřebujete pomoct?",
          text: "Napište nám pár vět o tom, co plánujete. Ozveme se a domluvíme další postup.",
          button_label: "Napsat zprávu",
          button_url: "/kontakt#formular",
        }),
      ],
    },
    {
      sort: 2,
      status: "published",
      title: "Služby",
      permalink: "/sluzby",
      seo_title: null,
      seo_description: "Konzultace, návrh, realizace a podpora – služby ukázkové firmy Launchpad.",
      blocks: [
        block("block_hero", {
          title: "Služby",
          text: "Od první konzultace po dlouhodobou podporu.",
          image: "@hero-services",
          size: "page",
          buttons: [{ label: "Napsat zprávu", url: "#formular", variant: "primary" }],
        }),
        block("block_text", {
          eyebrow: "Co nabízíme",
          title: "Celý projekt od jednoho týmu",
          text:
            "Nemusíte hledat zvlášť konzultanta, návrháře a dodavatele. Projekt s vámi projdeme od začátku do " +
            "konce a po předání zůstáváme k dispozici.",
          layout: "split",
          background: "white",
        }),
        block("block_services", { eyebrow: "Přehled", title: "Čemu se věnujeme", text: null, background: "white" }),
        block("block_feature_band", {
          eyebrow: "Proč my",
          title: "Výsledek, na který se dá spolehnout",
          text: "Pracujeme po etapách, s jedním kontaktem a bez skrytých nákladů.",
          image: "@why-us",
          points: [
            { text: "Jeden člověk, který o projektu ví všechno" },
            { text: "Cena po etapách – žádná překvapení" },
            { text: "Výsledek vidíte průběžně" },
            { text: "Podpora i po předání" },
          ],
        }),
        block("block_steps", {
          eyebrow: "Jak to probíhá",
          title: "Čtyři kroky k hotovému projektu",
          text: "Víte, co vás čeká a kolik to bude stát – ještě než začneme.",
          steps: [
            { title: "Konzultace", text: "Probereme, co potřebujete a čeho chcete dosáhnout." },
            { title: "Návrh", text: "Připravíme řešení s rozpočtem a harmonogramem." },
            { title: "Realizace", text: "Pracujeme po etapách, výsledky vidíte průběžně." },
            { title: "Podpora", text: "Po předání pomáháme s provozem i dalším rozvojem." },
          ],
        }),
        block("block_faq", {
          eyebrow: "Máte otázku?",
          title: "Časté dotazy",
          items: [
            { question: "Děláte i menší zakázky?", answer: "Ano. Velikost projektu nehraje roli – důležité je, abychom vám uměli pomoct." },
            { question: "Kolik stojí úvodní konzultace?", answer: "První schůzka je zdarma a k ničemu vás nezavazuje." },
            { question: "Pracujete i na dálku?", answer: "Ano, schůzky i celou spolupráci zvládneme online." },
          ],
        }),
        block("block_form", {
          location: HQ,
          anchor: "formular",
          eyebrow: "Co dál?",
          title: "Napište nám",
          text: singletons.site_settings.service_form_text,
        }),
      ],
    },
    {
      sort: 3,
      status: "published",
      title: "Kontakt",
      permalink: "/kontakt",
      seo_title: null,
      seo_description: "Kontakty na ukázkovou firmu Launchpad – kanceláře, otevírací doba a fakturační údaje.",
      blocks: [
        block("block_hero", {
          title: "Kontakt",
          text: "Zavolejte, napište, nebo se zastavte v jedné z kanceláří.",
          image: "@teaser",
          size: "page",
          buttons: [],
        }),
        block("block_locations", { eyebrow: "Kde nás najdete", title: "Kanceláře" }),
        block("block_contacts", {
          eyebrow: "Lidé",
          title: "S kým budete mluvit",
          text: null,
          background: "surface",
          // Bez fotek – ukázka siluet; fotku osoby nahraje klient v bloku
          contacts: [
            { sort: 1, name: "Jana Svobodová", position: "Vedoucí projektů", phone: "+420 777 100 200", email: "jana.svobodova@example.cz", silhouette: "female" },
            { sort: 2, name: "Petr Dvořák", position: "Obchod", phone: "+420 777 300 400", email: "petr.dvorak@example.cz", silhouette: "male" },
            { sort: 3, name: "Eva Králová", position: "Podpora", phone: null, email: "podpora@example.cz", silhouette: "female" },
            { sort: 4, name: "Tomáš Černý", position: "Pobočka Brno", phone: "+420 777 500 600", email: null, silhouette: "male" },
            { sort: 5, name: "Lucie Benešová", position: "Fakturace", phone: null, email: "fakturace@example.cz", silhouette: "female" },
          ],
        }),
        block("block_form", {
          location: HQ,
          anchor: "formular",
          eyebrow: "Formulář",
          title: "Napište nám",
          text: "Odpovíme obvykle do druhého pracovního dne.",
        }),
        block("block_text", {
          eyebrow: null,
          title: "Fakturační údaje",
          text: [
            "**Launchpad s.r.o.**  ",
            "Ukázková 1, 110 00 Praha 1",
            "",
            "IČ: 12345678  ",
            "DIČ: CZ12345678",
          ].join("\n"),
          layout: "stacked",
          background: "white",
        }),
      ],
    },
    {
      sort: 4,
      status: "published",
      title: "Blog",
      permalink: "/blog",
      seo_title: null,
      seo_description: "Novinky, návody a postřehy.",
      blocks: [
        block("block_hero", { title: "Blog", text: "Novinky, návody a postřehy.", image: null, size: "compact", buttons: [] }),
        block("block_articles", { eyebrow: null, title: null, limit: null, empty_text: "Zatím tu nejsou žádné články." }),
      ],
    },
    {
      sort: 5,
      status: "published",
      title: "Ochrana osobních údajů",
      permalink: "/ochrana-osobnich-udaju",
      seo_title: null,
      seo_description: "Jak zpracováváme osobní údaje z kontaktních formulářů.",
      blocks: [
        block("block_text", {
          eyebrow: null,
          title: null,
          layout: "stacked",
          background: "white",
          text: [
            "_Vzorový text – před spuštěním webu ho upravte podle skutečného zpracování údajů._",
            "",
            "Správcem osobních údajů je **Launchpad s.r.o.**, IČ 12345678, se sídlem Ukázková 1, 110 00 Praha 1 " +
              "(e-mail [info@example.com](mailto:info@example.com)).",
            "",
            "## Jaké údaje zpracováváme a proč",
            "",
            "Když nám pošlete zprávu přes formulář, zpracováváme jméno, e-mail, telefon a text zprávy. " +
              "Údaje používáme jen k tomu, abychom vám odpověděli (jednání o smlouvě, čl. 6 odst. 1 písm. b) GDPR).",
            "",
            "## Jak dlouho",
            "",
            // >>> backend
            "Zprávy uchováváme po dobu nezbytnou k vyřízení dotazu, nejdéle 3 roky – poté je web automaticky " +
              "smaže a ze záloh zmizí nejpozději o 30 dní později.",
            // <<< backend
            // >>> no-backend
            "Web zprávy z formuláře neukládá – rovnou je e-mailem předá do naší schránky. V ní zprávy uchováváme " +
              "po dobu nezbytnou k vyřízení dotazu, nejdéle 3 roky.",
            // <<< no-backend
            "",
            "## Kdo s údaji pracuje",
            "",
            "Zprávu z formuláře vyřizují jen naši pracovníci. Údaje neprodáváme ani nepoužíváme k marketingu. " +
              "Podle našich pokynů s nimi při provozu webu pracují tito zpracovatelé:",
            "",
            "- správce webu – provoz, údržba a zálohy webu,",
            "- INTERNET CZ, a.s. (Forpsi) – server v České republice, na kterém web běží,",
            "- Brevo (Francie) – doručení upozornění na novou zprávu e-mailem,",
            "- Cloudflare, Inc. – úložiště záloh webu a ochrana formulářů proti spamu (viz níže),",
            "- poskytovatel našich e-mailových schránek, do kterých zprávy přicházejí.",
            "",
            "## Vaše práva",
            "",
            "Máte právo na přístup k údajům, jejich opravu nebo výmaz, omezení zpracování a vznést námitku. " +
              "Stížnost můžete podat u Úřadu pro ochranu osobních údajů (www.uoou.cz).",
            "",
            "## Ochrana formulářů proti spamu",
            "",
            "Formuláře chráníme službou Cloudflare Turnstile (Cloudflare, Inc.). Když začnete formulář " +
              "vyplňovat, načte se z jejích serverů skript, který z údajů o prohlížeči a IP adresy ověří, že " +
              "zprávu neposílá robot. Cloudflare tyto údaje zpracovává jako náš zpracovatel jen k rozpoznání " +
              "robotů, nepoužívá je k profilování ani reklamě (jako samostatný správce je využívá ke zlepšování " +
              "rozpoznávání robotů). Právním základem je náš oprávněný zájem na ochraně před spamem (čl. 6 " +
              "odst. 1 písm. f) GDPR); data jsou nezbytná pro bezpečnost formuláře, proto se na ně neptáme v cookie " +
              "liště. Cloudflare je certifikovaný v rámci EU-US Data Privacy Framework. Podrobnosti: " +
              "[Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/).",
          ].join("\n"),
        }),
      ],
    },
  ],

  menu_items: [
    { sort: 1, menu: "header", visible: true, label: "Služby", page: "#pages:/sluzby", url: null },
    { sort: 2, menu: "header", visible: true, label: "Blog", page: "#pages:/blog", url: null },
    { sort: 3, menu: "header", visible: true, label: "Kontakt", page: "#pages:/kontakt", url: null },
    { sort: 4, menu: "footer", visible: true, label: "Služby", page: "#pages:/sluzby", url: null },
    { sort: 5, menu: "footer", visible: true, label: "Blog", page: "#pages:/blog", url: null },
    { sort: 6, menu: "footer", visible: true, label: "Kontakt", page: "#pages:/kontakt", url: null },
    { sort: 7, menu: "footer", visible: true, label: "Ochrana osobních údajů", page: "#pages:/ochrana-osobnich-udaju", url: null },
  ],

  articles: [
    {
      status: "published",
      title: "Spustili jsme nový web",
      slug: "spustili-jsme-novy-web",
      published_at: "2026-11-15T09:00:00.000Z",
      perex: "Ukázkový článek – blog se plní v administraci v Obsah → Články.",
      cover: "@hero-home",
      content: [
        "Vítejte na webu postaveném na šabloně **Launchpad**.",
        "",
        "Všechny texty, fotky, stránky i menu se upravují v administraci Directusu. Stránky se skládají " +
          "z bloků – úvodní fotka, text, čísla, služby, fotodlaždice, kroky, časté dotazy, formulář a další.",
      ].join("\n"),
    },
  ],

  // Ukázka pro klienta jako Koncept – na webu se ukáže, až ho v Obsah → Bannery zveřejní
  promo_banners: [
    {
      status: "draft",
      sort: 1,
      title: "Konzultace zdarma",
      text: "Do konce měsíce vám **první konzultaci** uděláme zdarma. Stačí se ozvat přes formulář.",
      image: "@teaser",
      button_label: "Domluvit konzultaci",
      button_url: "/kontakt#formular",
      layout: "stacked",
      theme: "light",
      delay: 2,
      dismiss_days: 7,
    },
  ],
};
