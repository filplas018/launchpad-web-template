import { describe, expect, it } from "vitest";

import { clientIp, RateLimiter } from "./rate-limit";

function limiter(limit = 2) {
  const clock = { now: 1_000_000 };
  return { clock, limiter: new RateLimiter(limit, 60_000, () => clock.now) };
}

describe("RateLimiter", () => {
  it("do limitu pustí, nad limit vrátí sekundy do konce okna (zaokrouhleno nahoru)", () => {
    const { clock, limiter: rl } = limiter();

    expect(rl.hit("1.1.1.1")).toBeNull();
    clock.now += 10_500;
    expect(rl.hit("1.1.1.1")).toBeNull();
    expect(rl.hit("1.1.1.1")).toBe(50);
  });

  it("počítá každou IP zvlášť", () => {
    const { limiter: rl } = limiter(1);

    expect(rl.hit("1.1.1.1")).toBeNull();
    expect(rl.hit("2.2.2.2")).toBeNull();
    expect(rl.hit("1.1.1.1")).toBe(60);
  });

  it("další požadavky okno neprodlužují; po jeho konci začíná nové", () => {
    const { clock, limiter: rl } = limiter(1);
    rl.hit("1.1.1.1");
    clock.now += 59_000;
    expect(rl.hit("1.1.1.1")).toBe(1);

    clock.now += 1_000;

    expect(rl.hit("1.1.1.1")).toBeNull();
  });
});

describe("clientIp", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    // Hodnotu od klienta by Caddy nepřevzal; kdyby ano, platí poslední položka (přidaná Caddy)
    ["10.0.0.1, 203.0.113.7", "203.0.113.7"],
    ["", "unknown"],
    [null, "unknown"],
  ])("X-Forwarded-For %s → %s", (header, expected) => {
    const headers = new Headers(header === null ? {} : { "X-Forwarded-For": header });

    expect(clientIp(headers)).toBe(expected);
  });
});
