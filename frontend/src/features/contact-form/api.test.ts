import { describe, expect, it, vi } from "vitest";

import { submitContact } from "./api";

const BODY = {
  location_id: 2,
  name: "Jana",
  email: "jana@example.cz",
  phone: "+420 777 123 456",
  message: "Dobrý den",
  website: "",
  turnstile_token: "token-1",
};

describe("submitContact", () => {
  it("POSTuje JSON i s provozovnou a telefonem přímo na /api/forms/contact", async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(submitContact(BODY)).resolves.toBe("success");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/forms/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(BODY),
    });
  });

  it.each([
    ["429 → rate-limited", () => Response.json({ detail: "Too many" }, { status: 429 }), "rate-limited"],
    ["403 → verification-failed", () => Response.json({ detail: "Ověření selhalo" }, { status: 403 }), "verification-failed"],
    ["503 → error", () => Response.json({ detail: "Nedostupné" }, { status: 503 }), "error"],
    ["422 → error", () => Response.json({ detail: [] }, { status: 422 }), "error"],
    ["500 → error", () => new Response("boom", { status: 500 }), "error"],
    ["200 s neočekávaným tělem → error", () => Response.json({ status: "queued" }), "error"],
    ["200 s ne-JSON tělem → error", () => new Response("<html>"), "error"],
  ])("%s", async (_case, respond, expected) => {
    vi.stubGlobal("fetch", vi.fn(async () => respond()));

    await expect(submitContact(BODY)).resolves.toBe(expected);
  });

  it("výpadek sítě → error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));

    await expect(submitContact(BODY)).resolves.toBe("error");
  });
});
