// Uživatel „Web – čtení“, jehož statickým tokenem (DIRECTUS_READ_TOKEN) čte obsah server webu:
// frontend (SSR) a backend (příjemce formuláře). Veřejná role vidí jen obrázky a videa, takže koncepty,
// bloky ani ostatní soubory přes API bez tokenu přečíst nejde. Běží uvnitř kontejneru Directusu:
//
//   make cms-push  →  … directus-sync push && node /directus/access/web-reader.mjs
//
// Volá ho i scripts/e2e.sh a deploy/deploy.sh vždy po directus-sync push (roli a její oprávnění
// zakládá push z cms/directus-config). Opakované spuštění jen nastaví token z prostředí – změna
// DIRECTUS_READ_TOKEN v .env se tak projeví dalším nasazením.
//
// Uživatel nemá e-mail ani heslo: přihlásit se jím nejde a nikdo ho nemůže zablokovat hádáním hesla
// (Directus po auth_login_attempts neúspěšných pokusech účet pozastaví a jeho token přestane platit).
const DIRECTUS_URL = "http://127.0.0.1:8055";
const ADMIN_TOKEN = process.env.DIRECTUS_ADMIN_TOKEN;
const READ_TOKEN = process.env.DIRECTUS_READ_TOKEN;
const ROLE_NAME = "Web – čtení";

if (!ADMIN_TOKEN) {
  console.error("Chybí DIRECTUS_ADMIN_TOKEN.");
  process.exit(1);
}
if (!READ_TOKEN || READ_TOKEN.length < 32) {
  console.error("DIRECTUS_READ_TOKEN chybí nebo má méně než 32 znaků (openssl rand -hex 32).");
  process.exit(1);
}

async function api(method, path, body) {
  const response = await fetch(`${DIRECTUS_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} → HTTP ${response.status}: ${text}`);
  }
  return text ? JSON.parse(text).data : null;
}

const [role] = await api("GET", `/roles?filter[name][_eq]=${encodeURIComponent(ROLE_NAME)}&fields=id`);
if (!role) {
  console.error(`Role „${ROLE_NAME}“ v Directusu není – nejdřív directus-sync push (cms/directus-config).`);
  process.exit(1);
}

const [user] = await api("GET", `/users?filter[role][_eq]=${role.id}&fields=id&limit=1`);
// Token se z API nedá přečíst (Directus ho maskuje) – nastaví se pokaždé
const values = { token: READ_TOKEN, status: "active" };
if (user) {
  await api("PATCH", `/users/${user.id}`, values);
  console.log(`Token uživatele role „${ROLE_NAME}“ nastaven.`);
} else {
  await api("POST", "/users", { first_name: "Web", last_name: "(čtení)", role: role.id, ...values });
  console.log(`Uživatel role „${ROLE_NAME}“ založen.`);
}
