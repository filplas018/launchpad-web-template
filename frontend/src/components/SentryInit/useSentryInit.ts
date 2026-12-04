"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { sentryOptions } from "@/lib/sentry";

// DSN přichází z runtime prostředí přes root layout (server component) – žádné NEXT_PUBLIC_* zapečené
// do bundlu. Inicializace jen jednou, i když se komponenta znovu připojí.
export function useSentryInit(dsn: string | undefined, environment: string): void {
  useEffect(() => {
    const options = sentryOptions(dsn, environment);
    if (options && !Sentry.getClient()) {
      Sentry.init(options);
    }
  }, [dsn, environment]);
}
