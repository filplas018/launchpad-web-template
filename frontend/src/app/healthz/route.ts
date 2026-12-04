// Healthcheck kontejneru (compose / deploy): proces Next.js odpovídá. Záměrně nevolá Directus ani
// backend – jejich výpadek nemá restartovat frontend.
export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({ status: "ok" });
}
