import { describe, expect, it, vi } from "vitest";

import { handleRevalidation, isAuthorized } from "./revalidate";

const SECRET = "s".repeat(32);

function request(body: string, authorization?: string): Request {
  return new Request("http://acme_frontend:3000/internal/revalidate", {
    method: "POST",
    headers: authorization ? { Authorization: authorization } : {},
    body,
  });
}

describe("isAuthorized", () => {
  it.each([
    [null, false],
    ["Basic abc", false],
    [`Bearer ${SECRET}x`, false],
    [`Bearer ${SECRET.slice(1)}`, false],
    [`bearer ${SECRET}`, false],
    [`Bearer ${SECRET}`, true],
  ])("%s → %s", (header, expected) => {
    expect(isAuthorized(header, SECRET)).toBe(expected);
  });
});

describe("handleRevalidation", () => {
  it("bez platného secretu vrátí 401 a nic neinvaliduje", async () => {
    const revalidate = vi.fn();

    const response = await handleRevalidation(request('{"collection":"articles"}', "Bearer wrong"), SECRET, revalidate);

    expect(response.status).toBe(401);
    expect(revalidate).not.toHaveBeenCalled();
  });

  it.each([
    ["neplatný JSON", "{"],
    ["chybějící kolekce", "{}"],
    ["prázdná kolekce", '{"collection":"  "}'],
    ["příliš dlouhý tag", JSON.stringify({ collection: "a".repeat(257) })],
  ])("%s → 400", async (_case, body) => {
    const revalidate = vi.fn();

    const response = await handleRevalidation(request(body, `Bearer ${SECRET}`), SECRET, revalidate);

    expect(response.status).toBe(400);
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("invaliduje tag kolekce z těla požadavku Directus Flow", async () => {
    const revalidate = vi.fn();

    const response = await handleRevalidation(request('{"collection":"articles"}', `Bearer ${SECRET}`), SECRET, revalidate);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ revalidated: true });
    expect(revalidate).toHaveBeenCalledExactlyOnceWith("articles");
  });
});
