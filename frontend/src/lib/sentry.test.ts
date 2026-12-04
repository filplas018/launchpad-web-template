import { describe, expect, it } from "vitest";

import { sentryOptions } from "./sentry";

describe("sentryOptions", () => {
  it("bez DSN je Sentry vypnuté", () => {
    expect(sentryOptions(undefined, "production")).toBeNull();
    expect(sentryOptions("", "production")).toBeNull();
  });

  it("s DSN neposílá IP, cookies, těla požadavků ani lokální proměnné", () => {
    const options = sentryOptions("https://key@o1.ingest.sentry.io/1", "staging");

    expect(options).toMatchObject({
      dsn: "https://key@o1.ingest.sentry.io/1",
      environment: "staging",
      dataCollection: { userInfo: false, cookies: false, httpBodies: [], stackFrameVariables: false },
    });
    expect(options?.dataCollection?.httpHeaders).toMatchObject({
      request: { deny: expect.arrayContaining(["x-forwarded-for"]) },
    });
    expect(options?.integrations).toBeUndefined();
  });
});
