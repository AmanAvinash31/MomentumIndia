/* Fan pick rate limiter (v1.4.184 §14) — pure, no imports, no I/O.
 *
 * 12 picks per minute per IP on POST /api/fan/pick. The bucket map is
 * pruned on a 60-second interval (the same pattern as the generic
 * limiter in server/index.ts) — never once at boot, which was the
 * v1.4.183 defect: a boot-only cleanup lets the map grow without
 * bound. Kept in its own module so the unit test can drive it
 * without importing the storage layer (which opens data.db). */

export const FAN_PICK_RATE_LIMIT_MAX = 12;
export const FAN_PICK_RATE_LIMIT_WINDOW_MS = 60 * 1000;

export interface FanPickRateLimiter {
  allow: (ip: string, now?: number) => boolean;
  prune: (now?: number) => void;
  size: () => number;
}

export function createFanPickRateLimiter(
  max: number = FAN_PICK_RATE_LIMIT_MAX,
  windowMs: number = FAN_PICK_RATE_LIMIT_WINDOW_MS,
): FanPickRateLimiter {
  const buckets = new Map<string, number[]>();
  const prune = (now: number = Date.now()) => {
    for (const [ip, stamps] of buckets.entries()) {
      const kept = stamps.filter((t) => now - t < windowMs);
      if (kept.length === 0) buckets.delete(ip);
      else buckets.set(ip, kept);
    }
  };
  return {
    allow: (ip: string, now: number = Date.now()) => {
      const stamps = (buckets.get(ip) ?? []).filter((t) => now - t < windowMs);
      if (stamps.length >= max) {
        buckets.set(ip, stamps);
        return false;
      }
      stamps.push(now);
      buckets.set(ip, stamps);
      return true;
    },
    prune,
    size: () => buckets.size,
  };
}
