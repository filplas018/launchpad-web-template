// Statický token DIRECTUS_ADMIN_TOKEN (directus-sync, seed, typy, E2E) patří servisnímu uživateli
// „Nasazení“ s rolí Administrator, ne lidskému adminovi. Directus při prvním startu dá token
// prvnímu adminovi (ADMIN_EMAIL) – tento skript ho přesune:
//
//   make cms-push / deploy.sh / scripts/e2e.sh → … directus-sync push && node /directus/access/deploy-token.mjs
//
// Proč: Directus po auth_login_attempts chybných přihlášeních účet pozastaví a pozastavenému účtu
// přestane platit i token. Kdo zná e-mail admina, by tak hádáním hesla zablokoval nasazení.
// Servisní uživatel nemá e-mail ani heslo – přihlásit se jím ani ho zablokovat nejde.
//
// Postup: založí servisního uživatele (bez tokenu) a jedním dávkovým PATCH v jedné transakci
// odebere token adminovi a dá ho servisnímu uživateli – token nikdy nezůstane bez majitele.
// Když token už drží servisní uživatel, nic se nemění.

const DIRECTUS_URL = "http://127.0.0.1:8055";
const TOKEN = process.env.DIRECTUS_ADMIN_TOKEN;
const NAME = "Nasazení";

if (!TOKEN) {
  console.error("Chybí DIRECTUS_ADMIN_TOKEN.");
  process.exit(1);
}

async function api(token, method, path, body) {
  const response = await fetch(`${DIRECTUS_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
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

const holder = await api(TOKEN, "GET", "/users/me?fields=id,email,first_name,role.id");
if (holder.email === null && holder.first_name === NAME) {
  console.log(`Token nasazení drží servisní uživatel „${NAME}“.`);
  process.exit(0);
}

const values = { status: "active", role: holder.role.id };
const [existing] = await api(
  TOKEN,
  "GET",
  `/users?filter[first_name][_eq]=${encodeURIComponent(NAME)}&filter[email][_null]=true&fields=id&limit=1`,
);
const service = existing
  ? await api(TOKEN, "PATCH", `/users/${existing.id}?fields=id`, values)
  : await api(TOKEN, "POST", "/users?fields=id", { first_name: NAME, last_name: "(token)", ...values });

await api(TOKEN, "PATCH", "/users?fields=id", [
  { id: holder.id, token: null },
  { id: service.id, token: TOKEN },
]);
console.log(`Token nasazení přesunut z ${holder.email ?? holder.id} na servisního uživatele „${NAME}“.`);
