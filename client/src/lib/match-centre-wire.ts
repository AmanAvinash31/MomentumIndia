/**
 * Match Centre board wire (v1.4.198) — the board reads the live Desk
 * wire, as pure helpers so it is unit-testable without a DOM.
 *
 * ENDPOINT CORRECTION (verified in code — see PATCH_NOTES §198.0):
 * the wire is GET /api/desk-wire (server/routes-desk.ts:103), which
 * returns published Desk articles ONLY — articlesStorage.list(
 * "published", 50), ORDER BY published_at DESC — mapped to {title,
 * excerpt, slug, g, image, published_at, ..., byline: "Momentum
 * India Desk", provenance: {source: "Momentum India Desk",
 * confidence: "verified"}}. It is NOT /api/agent/news
 * (server/routes-agent.ts:100), which returns the RSS wire feed
 * (agent_news table, confidence "reported", external publishers).
 * Merging that feed into the verified board would violate the
 * standing verified-data rule. The News tab keeps its
 * /api/agent/news query as-is; only the board reads /api/desk-wire.
 *
 * Merge shape (reuses the v1.4.190 recap shape in
 * client/src/lib/yday-stories.ts — mergeYdayStories — not a second
 * mechanism):
 *   - wire entries first (newest first by published_at), then every
 *     shipped article whose slug is not already present;
 *   - a missing/failed/empty wire leaves the shipped list alone, so
 *     the page renders from shipped data with no flash of empty and
 *     no error UI to the reader.
 *
 * The wire response carries NO body/paras — normalised rows carry
 * body "" and paras [] (the board functions never read body/paras:
 * buildBoard uses slug+date, trendTopics uses slug, topStories uses
 * date+slug, deskSignals uses date). A wire row belongs to a day
 * when its published_at converts to that IST calendar date
 * (shared istDateOf — NOT a UTC-date slice: 2026-12-07T20:00:00Z
 * is 8 Dec in IST).
 *
 * LIMITATIONS (recorded in PATCH_NOTES §198.0; cards + trend window
 * closed in v1.4.206):
 *   - Cards are DERIVED (v1.4.206): the latest result story per
 *     sport in the merged set, curated copy where a spec exists for
 *     the selected slug, generated copy from the story's own
 *     title/dek otherwise. A wire row for a shipped slug counts on
 *     the shipped story's date (boardStoryDate), so a re-publish
 *     date cannot outrank a genuinely newer result.
 *   - trendTopics counts a ROLLING 7-day window ending on the
 *     newest story date (v1.4.206); the badge label rolls with it.
 *   - WCC_LENS is a hardcoded verified state (7.5–5.5, final); wire
 *     stories do NOT update it. The lens stays manual.
 *   - The wire returns at most the NEWEST 50 published rows. That
 *     covers the newest story date and today's stories; the shipped
 *     list fills everything else via the merge.
 */
import { istDateOf } from "@shared/time-ist";
import type { Article } from "@/data";

/** One row of the /api/desk-wire response (the board needs only these fields; the route returns more). */
export type BoardWireRow = {
  slug?: string | null;
  title?: string | null;
  excerpt?: string | null;
  g?: string | null;
  image?: string | null;
  published_at?: string | null;
};

/**
 * Normalise one wire row to an Article, or null (skipped) when the
 * slug is missing/empty or published_at yields no IST date. Never
 * throws.
 */
export function normalizeWireArticle(row: BoardWireRow | null | undefined): Article | null {
  if (!row || typeof row.slug !== "string" || !row.slug) return null;
  const date = istDateOf(row.published_at ?? null);
  if (!date) return null;
  return {
    slug: row.slug,
    title: String(row.title ?? ""),
    dek: row.excerpt ?? "",
    date,
    g: row.g ?? "asian",
    img: row.image ?? "",
    body: "",
    paras: [],
    kind: "news",
  };
}

/**
 * Merge wire-first, deduped by slug: every normalised wire story
 * (newest first by published_at), then every shipped article whose
 * slug is not already present. Either side may be empty; the result
 * is [] only when both are empty.
 */
export function mergeBoardArticles(
  wireRows: readonly BoardWireRow[] | undefined | null,
  shipped: readonly Article[],
): Article[] {
  const wire: Article[] = [];
  if (wireRows) {
    const sorted = [...wireRows].sort((a, b) =>
      String(b?.published_at ?? "").localeCompare(String(a?.published_at ?? "")),
    );
    for (const row of sorted) {
      const article = normalizeWireArticle(row);
      if (article) wire.push(article);
    }
  }
  const seen = new Set<string>();
  const out: Article[] = [];
  for (const a of [...wire, ...shipped]) {
    if (!a || !a.slug || seen.has(a.slug)) continue;
    seen.add(a.slug);
    out.push(a);
  }
  return out;
}

/**
 * The board snapshot date: the newest article date, clamped to
 * today (IST calendar date of now). NEVER a future date, NEVER a
 * fixture date — the input is articles only; fixture dates live in
 * the specs and must never be passed in. Returns `fallback` when
 * the list is empty or no date is valid. `today` is injectable for
 * tests; when omitted it is istDateOf(now).
 *
 * The snapshot's as-of time is the 8:00 pm SGT convention carried
 * over from the 8 Dec snapshot (SNAPSHOT_ASOF_TIME in
 * match-centre-time.ts): snapshotInstant(date) appends it, and
 * formatSnapshotLabel renders it zone-aware.
 */
export function deriveBoardSnapshotDate(
  articles: readonly Article[],
  fallback: string,
  today?: string,
): string {
  const now = today ?? istDateOf(new Date().toISOString());
  let newest = "";
  for (const a of articles ?? []) {
    const d = a?.date;
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (d > newest) newest = d;
  }
  if (!newest) return fallback;
  return newest > now ? now : newest;
}
