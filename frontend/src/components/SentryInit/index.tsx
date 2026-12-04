"use client";

import { useSentryInit } from "./useSentryInit";

type Props = {
  dsn: string | undefined;
  environment: string;
};

export function SentryInit({ dsn, environment }: Props) {
  useSentryInit(dsn, environment);
  return null;
}
