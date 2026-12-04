import { connection } from "next/server";

import { type Env, getEnv } from "./env";

// `connection()` vyřadí volající stránku z prerenderingu při `next build`: build v CI nemá runtime
// proměnné ani Directus a hodnoty jako SITE_URL se nesmí zapéct do HTML image.
export async function getRuntimeEnv(): Promise<Env> {
  await connection();
  return getEnv();
}
