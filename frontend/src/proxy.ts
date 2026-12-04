import { NextResponse } from "next/server";

import { getEnv, isIndexable } from "@/lib/env";

// Mimo produkci (staging, lokál) se nic nesmí indexovat – doplněk k Disallow v robots.txt,
// který platí i pro přímé odkazy na jednotlivé stránky.
export function proxy(): NextResponse {
  const response = NextResponse.next();
  if (!isIndexable(getEnv().SITE_ENV)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|healthz).*)"],
};
