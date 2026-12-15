import { type APIRequestContext, expect, request, test } from "@playwright/test";

import { ADMIN_EMAIL, CMS_URL, MAILPIT_URL } from "../env";

// ID nejnovější zprávy v Mailpitu podle vyhledávacího dotazu ("" = žádná)
async function newestMessageId(mailpit: APIRequestContext, query: string): Promise<string> {
  const response = await mailpit.get("/api/v1/search", { params: { query } });
  const { messages } = (await response.json()) as { messages: { ID: string }[] };
  return messages[0]?.ID ?? "";
}

// Directus odpoví na žádost o obnovu hesla vždy 204 (nesmí prozradit, jestli účet existuje) –
// že e-mail opravdu odešel, ukáže až Mailpit. Bez nastaveného SMTP by Directus chybu jen zalogoval.
test("Directus pošle e-mail s odkazem na obnovu hesla", async () => {
  const cms = await request.newContext({ baseURL: CMS_URL, ignoreHTTPSErrors: true });
  const mailpit = await request.newContext({ baseURL: MAILPIT_URL });
  const query = `to:${ADMIN_EMAIL} subject:"Password Reset"`;
  await mailpit.delete("/api/v1/search", { params: { query } });

  const response = await cms.post("/auth/password/request", { data: { email: ADMIN_EMAIL } });

  expect(response.status()).toBe(204);
  await expect.poll(() => newestMessageId(mailpit, query)).not.toBe("");
  const message = await mailpit.get(`/api/v1/message/${await newestMessageId(mailpit, query)}`);
  const { HTML } = (await message.json()) as { HTML: string };
  expect(HTML).toContain(`${CMS_URL}/admin/reset-password?token=`);

  await cms.dispose();
  await mailpit.dispose();
});
