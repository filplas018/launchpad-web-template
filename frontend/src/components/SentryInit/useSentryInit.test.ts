// @vitest-environment jsdom
import * as Sentry from "@sentry/nextjs";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSentryInit } from "./useSentryInit";

vi.mock("@sentry/nextjs", () => ({ init: vi.fn(), getClient: vi.fn() }));

beforeEach(() => {
  vi.mocked(Sentry.init).mockReset();
  vi.mocked(Sentry.getClient).mockReset();
});

describe("useSentryInit", () => {
  it("bez DSN Sentry neinicializuje", () => {
    renderHook(() => useSentryInit(undefined, "production"));

    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it("s DSN z runtime inicializuje Sentry v prohlížeči bez PII", () => {
    renderHook(() => useSentryInit("https://key@o1.ingest.sentry.io/1", "staging"));

    expect(Sentry.init).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        dsn: "https://key@o1.ingest.sentry.io/1",
        environment: "staging",
        dataCollection: expect.objectContaining({ userInfo: false }),
      }),
    );
  });

  it("již běžící klient se neinicializuje podruhé", () => {
    vi.mocked(Sentry.getClient).mockReturnValue({} as ReturnType<typeof Sentry.getClient>);

    renderHook(() => useSentryInit("https://key@o1.ingest.sentry.io/1", "production"));

    expect(Sentry.init).not.toHaveBeenCalled();
  });
});
