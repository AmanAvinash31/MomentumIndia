/**
 * Generic per-key sliding-window throttle (v1.4.185 §1.7).
 *
 * Pure factory (no HTTP, no timers of its own — the caller owns the
 * prune interval, the same pattern as the fan-pick limiter in
 * ./fan-pick-limiter). Keys are IPs (or any string); values are the
 * timestamps of allowed calls inside the window.
 */
export interface Throttle {
  allow(key: string, now?: number): boolean;
  count(key: string, now?: number): number;
  prune(now?: number): void;
  size(): number;
}

export function createThrottle(max: number, windowMs: number): Throttle {
  const buckets = new Map<string, number[]>();
  const fresh = (list: number[], now: number) => list.filter((t) => now - t < windowMs);
  return {
    allow(key: string, now: number = Date.now()): boolean {
      const list = fresh(buckets.get(key) ?? [], now);
      if (list.length >= max) {
        buckets.set(key, list);
        return false;
      }
      list.push(now);
      buckets.set(key, list);
      return true;
    },
    count(key: string, now: number = Date.now()): number {
      return fresh(buckets.get(key) ?? [], now).length;
    },
    prune(now: number = Date.now()): void {
      for (const [key, list] of buckets.entries()) {
        const kept = fresh(list, now);
        if (kept.length === 0) buckets.delete(key);
        else buckets.set(key, kept);
      }
    },
    size(): number {
      return buckets.size;
    },
  };
}

/**
 * Export throttle (§1.7): 10 exports per 10 minutes per IP. Shared
 * by /api/export/:name (routes-misc.ts) and the events CSV/ICS
 * exports (routes-events.ts). Pruned on a 60-second interval owned
 * by the route module that mounts it.
 */
export const exportThrottle = createThrottle(10, 10 * 60 * 1000);
