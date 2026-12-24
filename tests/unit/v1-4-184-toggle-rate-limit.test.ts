/**
 * v1.4.184 §14 — the fan-pick rate limiter: 12 picks per minute per IP.
 *
 * The factory lives in server/fan-pick-limiter.ts (pure, no imports)
 * so this test drives it without importing the storage layer. The
 * route wiring (POST /api/fan/pick checks it first and returns 429)
 * is pinned by source assertions in v1-4-184.test.ts.
 */
import { describe, it, expect } from "vitest";
import {
  FAN_PICK_RATE_LIMIT_MAX,
  FAN_PICK_RATE_LIMIT_WINDOW_MS,
  createFanPickRateLimiter,
} from "../../server/fan-pick-limiter";

describe("v1.4.184 — fan pick rate limiter", () => {
  it("allows 12 picks per minute per IP and refuses the 13th", () => {
    expect(FAN_PICK_RATE_LIMIT_MAX).toBe(12);
    expect(FAN_PICK_RATE_LIMIT_WINDOW_MS).toBe(60 * 1000);
    const limiter = createFanPickRateLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 12; i++) {
      expect(limiter.allow("203.0.113.7", t0 + i * 100)).toBe(true);
    }
    expect(limiter.allow("203.0.113.7", t0 + 1300)).toBe(false);
  });

  it("isolates IPs — one visitor's burst does not block another", () => {
    const limiter = createFanPickRateLimiter();
    const t0 = 2_000_000;
    for (let i = 0; i < 12; i++) limiter.allow("203.0.113.7", t0 + i);
    expect(limiter.allow("198.51.100.42", t0 + 13)).toBe(true);
  });

  it("re-allows after the window passes", () => {
    const limiter = createFanPickRateLimiter();
    const t0 = 3_000_000;
    for (let i = 0; i < 12; i++) limiter.allow("203.0.113.7", t0 + i);
    expect(limiter.allow("203.0.113.7", t0 + 60_000)).toBe(true);
  });

  it("prune drops expired buckets so the map does not grow without bound", () => {
    const limiter = createFanPickRateLimiter();
    const t0 = 4_000_000;
    limiter.allow("203.0.113.7", t0);
    limiter.allow("198.51.100.42", t0);
    expect(limiter.size()).toBe(2);
    limiter.prune(t0 + 61_000);
    expect(limiter.size()).toBe(0);
  });
});
