/**
 * Yesterday's highlights (v1.4.190 Part B) — the YDAY recap modal's
 * story list, as pure helpers so it is unit-testable without a DOM.
 *
 * The modal used to filter only the STATIC shipped ARTICLES list by
 * a.date === yesterday (IST). That list stops at 2026-12-02, so for
 * any later yesterday it showed the empty state even when the Desk
 * had published stories. The fix merges the live Desk wire
 * (/api/desk-wire) with the static list:
 *
 *   - wire entries first (newest first by published_at), then static
 *     entries whose slug is not already present;
 *   - a wire item belongs to yesterday when its published_at converts
 *     to the IST calendar date == yday (shared istDateOf — NOT a
 *     UTC-date slice: 2026-12-07T20:00:00Z is 8 Dec in IST);
 *   - a missing/failed wire (null/undefined/empty) leaves the static
 *     list alone, so the modal still works cold or offline.
 *
 * The wire shape is confirmed in server/routes-desk.ts (and live):
 * { articles: [{ title, excerpt, slug, g, image, published_at, ...,
 * byline: "Momentum India Desk" }] } — published_at is an ISO UTC
 * timestamp (or null for a date-only row, which never matches a day).
 */
import { istDateOf } from "@shared/time-ist";

/** One row in the YDAY modal: title + dek, linked to /news/<slug>. */
export type YdayStory = {
  slug: string;
  title: string;
  dek: string;
};

/** The wire fields the recap needs (the route returns more). */
export type WireArticle = {
  slug: string;
  title: string;
  excerpt?: string | null;
  published_at?: string | null;
};

/**
 * Wire articles published on the given IST date (YYYY-MM-DD),
 * newest first. Returns [] for a missing/failed wire — never throws.
 */
export function wireYdayStories(
  wire: readonly WireArticle[] | undefined | null,
  yday: string,
): YdayStory[] {
  if (!wire || !yday) return [];
  const rows = wire.filter(
    (w) => w && typeof w.slug === "string" && w.slug && istDateOf(w.published_at ?? null) === yday,
  );
  // Newest first by published_at; stable for equal/missing times
  // (missing times never reach here — istDateOf("") is "").
  const sorted = [...rows].sort((a, b) =>
    String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")),
  );
  return sorted.map((w) => ({
    slug: w.slug,
    title: String(w.title ?? ""),
    dek: String(w.excerpt ?? ""),
  }));
}

/**
 * Merge wire-first, deduped by slug: every wire story, then every
 * static story whose slug is not already present. Either side may be
 * empty; the result is [] only when both sides are empty.
 */
export function mergeYdayStories(
  wireStories: readonly YdayStory[],
  staticStories: readonly YdayStory[],
): YdayStory[] {
  const seen = new Set<string>();
  const out: YdayStory[] = [];
  for (const s of [...wireStories, ...staticStories]) {
    if (!s || !s.slug || seen.has(s.slug)) continue;
    seen.add(s.slug);
    out.push(s);
  }
  return out;
}
