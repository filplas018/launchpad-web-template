import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

// Tělo posílá Directus Flow: { "collection": "{{$trigger.collection}}" }.
// 256 znaků je limit Next.js pro délku tagu.
const payloadSchema = z.object({ collection: z.string().trim().min(1).max(256) });

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export function isAuthorized(authorization: string | null, secret: string): boolean {
  const prefix = "Bearer ";
  if (!authorization?.startsWith(prefix)) {
    return false;
  }
  // Porovnání otisků stejné délky v konstantním čase – délka ani shoda prefixu secretu neuniknou.
  return timingSafeEqual(sha256(authorization.slice(prefix.length)), sha256(secret));
}

export async function handleRevalidation(
  request: Request,
  secret: string,
  revalidate: (tag: string) => void,
): Promise<Response> {
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const payload: unknown = await request.json().catch(() => undefined);
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ detail: "Invalid payload" }, { status: 400 });
  }

  // Tag = název kolekce; každý fetch z Directusu je otagovaný svou kolekcí (src/lib/directus).
  revalidate(parsed.data.collection);
  return Response.json({ revalidated: true });
}
