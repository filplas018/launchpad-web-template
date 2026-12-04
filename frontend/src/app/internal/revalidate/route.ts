import { revalidateTag } from "next/cache";

import { getEnv } from "@/lib/env";
import { handleRevalidation } from "@/lib/revalidate";

// Volá Directus Flow přes síť projektu (http://<slug>_frontend:3000/internal/revalidate);
// zvenku Caddy /internal/* neposílá dál (404). Ochranou je navíc Bearer secret.
export async function POST(request: Request): Promise<Response> {
  // expire: 0 – další požadavek dostane čerstvá data, ne zastaralou verzi (webhook nemůže použít updateTag)
  return handleRevalidation(request, getEnv().REVALIDATION_SECRET, (tag) => revalidateTag(tag, { expire: 0 }));
}
