// Konfigurace CLI directus-sync uvnitř kontejneru Directusu (wrapper /usr/local/bin/directus-sync
// spouští CLI z /directus/sync, kde tenhle soubor leží).
//
//   make cms-pull  → directus-sync pull  (lokální Directus → cms/directus-config, commit)
//   make cms-push  → directus-sync push  (cms/directus-config → lokální Directus)
//   deploy.sh      → directus-sync diff + push (stav zapečený v image → produkce)
//
// Přihlašuje se statickým tokenem admina (ADMIN_TOKEN nastaví Directus při prvním startu) – změna
// hesla admina v administraci tedy nasazení nerozbije.
module.exports = {
  directusUrl: 'http://127.0.0.1:8055',
  directusToken: process.env.DIRECTUS_ADMIN_TOKEN,
  dumpPath: '/directus/sync/directus-config',
  // Stabilní pořadí klíčů = čitelné diffy v pull requestech
  sortJson: true,
  // GraphQL / OpenAPI specifikace jsou odvozené ze schématu – v gitu by jen šuměly
  specs: false,
};
