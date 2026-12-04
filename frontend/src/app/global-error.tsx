"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Náhrada root layoutu při chybě v něm samotném (např. neplatná konfigurace prostředí).
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="cs">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h1>Něco se pokazilo</h1>
        <p>Omlouváme se, web je dočasně nedostupný. Zkuste to prosím později.</p>
      </body>
    </html>
  );
}
