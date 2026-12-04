import { describe, expect, it, vi } from "vitest";

const calls: string[] = [];

vi.mock("next/server", () => ({
  connection: vi.fn(async () => {
    calls.push("connection");
  }),
}));

vi.mock("./env", () => ({
  getEnv: vi.fn(() => {
    calls.push("getEnv");
    return { SITE_URL: "https://example.cz" };
  }),
}));

const { getRuntimeEnv } = await import("./runtime-env");

describe("getRuntimeEnv", () => {
  it("čte prostředí až po connection(), tedy nikdy při prerenderingu v buildu", async () => {
    await expect(getRuntimeEnv()).resolves.toEqual({ SITE_URL: "https://example.cz" });
    expect(calls).toEqual(["connection", "getEnv"]);
  });
});
