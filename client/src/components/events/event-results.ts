/**
 * Verified results on event cards (F1-3 / F1-4: "schedule = results archive").
 *
 * The site's existing verified-results source is the Match Centre feed,
 * GET /api/agent/results — the same wire the LatestScoresStrip reads
 * (see server/routes-agent.ts; rows live in the `results` table:
 * sport, date_ist, headline, score_text, source, url, published_at).
 * This module reuses that feed; it invents no new data source and no
 * result, score or medallist.
 *
 * The feed carries NO event_id, so a result is attributed to an event
 * only when ALL of these hold:
 *   1. the event is completed (liveStatus === "completed", from the
 *      visitor's current date) — an upcoming event never shows a result;
 *   2. the result's sport matches the event's sport (case-insensitive,
 *      either side containing the other, e.g. "Badminton" / "Para Badminton");
 *   3. the result's date_ist falls inside the event window
 *      [start_date, end_date + 1 day] (the +1 day catches next-day reports
 *      of a final);
 *   4. the headline contains a distinctive keyword from the event's own
 *      name (e.g. "syed modi", "ranji", "tata steel") — generic names
 *      with no distinctive token ("National Squash Championships" has
 *      none once "national"/"championships" are stripped) match nothing,
 *      rather than risking a wrong attribution.
 * Otherwise the card shows date/venue only. The headline is shown
 * verbatim from the feed; the feed's external source URL is NEVER
 * linked (the site's news never links out).
 *
 * Note the preview's worked example — Hong Kong Open, 17–22 Nov 2026,
 * "Lakshya Sen reached the semi-final …" — is NOT in the 389-event
 * directory (it is an overseas event), so no directory card can carry
 * it. The mechanism above will surface that result on a directory card
 * only for an event that is actually in the directory.
 *
 * The feed returns at most 200 rows per call (server cap), so only
 * results inside the latest 200 feed rows can surface on a card. A
 * per-event results endpoint (event_id on the result rows) would remove
 * that window; it does not exist yet and is a server job, not built here.
 */
import { useQuery } from "@tanstack/react-query";
import { addDaysIso, liveStatus } from "@shared/events-directory";
import type { DirectoryPageEvent } from "./events-types";

export interface AgentResult {
  id?: number;
  sport: string;
  date_ist: string;
  headline: string;
  score_text?: string | null;
  source?: string | null;
  published_at?: string | null;
}

type EventLike = Pick<
  DirectoryPageEvent,
  "event_id" | "event_name" | "official_event_name" | "sport" | "discipline" | "sport_category" | "start_date" | "end_date" | "date_status" | "date_precision" | "event_status"
>;

// v1.4.85: limit 500, not 200 — the feed passed 200 rows on 22 Nov 2026
// and the 200-row window cut the 17-Oct rows out of v-229's result
// section (the approved preview shows two rows, 29 Oct + 17 Oct). The
// server cap was raised to 500 alongside this (routes-agent.ts).
const RESULTS_URL = "/api/agent/results?limit=500";

/** The Match Centre feed, fetched once per page (react-query dedupes). */
export function useEventResults() {
  return useQuery<AgentResult[]>({
    queryKey: ["/api/agent/results", "event-cards"],
    queryFn: async () => {
      const res = await fetch(RESULTS_URL);
      if (!res.ok) return [];
      const data = await res.json().catch(() => null);
      return Array.isArray(data?.results) ? (data.results as AgentResult[]) : [];
    },
    staleTime: 15 * 60 * 1000,
  });
}

const STOPWORDS = new Set([
  "national", "championship", "championships", "international", "india", "indian",
  "open", "trophy", "cup", "league", "games", "grand", "prix", "classic", "tour",
  "world", "asia", "asian", "senior", "junior", "youth", "sub-junior", "subjunior",
  "men", "women", "mens", "womens", "boys", "girls", "mixed", "elite", "annual",
  "edition", "season", "final", "finals", "super", "premier", "invitational",
  "memorial", "state", "all", "federation", "association", "champions", "champion",
  "the", "and", "for", "of", "in", "at", "to", "1st", "2nd", "3rd",
  "inter", "district", "tournament", "team",
  // v1.4.85 — four words that caused misattributions against the
  // 195-row seed feed (16–30 Oct 2026), verified by enumerating the
  // matcher over all 389 events:
  // - "inter": a relational prefix, not a name (Inter-District,
  //   Inter-State, Inter-University — and club names like "Inter
  //   Kashi"). It matched an ISL headline to v-328 (Dr. T. Ao
  //   Inter-District Football Tournament).
  // - "district": the administrative unit in "Inter-District" names;
  //   a headline mentioning a district is not about the tournament.
  // - "tournament": a generic event-type word, same class as
  //   "championship" / "cup" / "league" (which were already stopped).
  // - "team": every team event name contains it (v-229's official name
  //   is "Zimbabwe women's cricket team in India…"). It matched an
  //   Asian Games headline ("…Cricket Team Wins Country's First Gold
  //   in Aichi") to the Zimbabwe series. After the fix v-229 matches
  //   exactly its two real results (29 Oct, 17 Oct four-wicket win).
]);

/** Ordinal tokens ("25th", "11th") are not distinctive — they mark an
 * edition number, and "1st"/"2nd"/"3rd" were already stopped. */
const ORDINAL_TOKEN = /^\d+(st|nd|rd|th)$/;

/**
 * Distinctive keywords from the event's own name(s). Years, ordinals
 * and generic words are stripped; what is left must be at least 4
 * characters. The event's own sport words (sport / discipline /
 * category — e.g. "cricket", "archery", "badminton") are stripped too:
 * the sport already has to match separately, so letting it count as a
 * keyword would attribute any same-sport headline in the window to the
 * event (e.g. a Police Games badminton headline to the Junior National
 * Badminton Championship). Returns [] when nothing distinctive survives
 * — such an event can never be matched to a result.
 */
export function eventResultKeywords(
  ev: Pick<EventLike, "event_name" | "official_event_name" | "sport"> & {
    discipline?: string | null;
    sport_category?: string | null;
  },
): string[] {
  const names = [ev.event_name, ev.official_event_name ?? ""].filter(Boolean);
  const found = new Set<string>();
  for (const name of names) {
    const tokens = name
      .toLowerCase()
      .replace(/20\d\d(-\d\d)?/g, " ")
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/[\s-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 4 && !STOPWORDS.has(t) && !/^\d+$/.test(t) && !ORDINAL_TOKEN.test(t));
    for (const t of tokens) found.add(t);
  }
  // Strip the sport's own words (sport / discipline / category).
  for (const field of [ev.sport, ev.discipline ?? "", ev.sport_category ?? ""]) {
    for (const w of field.toLowerCase().split(/[^a-z]+/)) {
      if (w.length >= 4) found.delete(w);
    }
  }
  return [...found];
}

function sportMatches(resultSport: string, eventSport: string): boolean {
  const a = (resultSport ?? "").trim().toLowerCase();
  const b = (eventSport ?? "").trim().toLowerCase();
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

/**
 * Verified results attributable to this event, latest first, at most 2.
 * Empty when the event is not completed, when no feed row matches, or
 * when the event name carries no distinctive keyword.
 */
export function matchEventResults(ev: EventLike, results: AgentResult[], today: string): AgentResult[] {
  if (!ev?.event_id || !ev.event_name) return [];
  if (liveStatus(ev, today) !== "completed") return [];
  const keywords = eventResultKeywords(ev);
  if (keywords.length === 0) return [];
  // v1.4.161: dates are nullable now; this runs only for completed
  // events (guarded above), so the ?? "" never fires at runtime.
  const windowEnd = addDaysIso(ev.end_date ?? "", 1);
  const seen = new Set<string>();
  const matched = results.filter((r) => {
    if (!r?.headline || !r.date_ist) return false;
    if (!sportMatches(r.sport, ev.sport)) return false;
    if (r.date_ist < (ev.start_date ?? "") || r.date_ist > windowEnd) return false;
    const headline = r.headline.toLowerCase();
    return keywords.some((k) => headline.includes(k));
  });
  matched.sort((a, b) => (b.date_ist || "").localeCompare(a.date_ist || ""));
  const out: AgentResult[] = [];
  for (const r of matched) {
    const key = (r.headline ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
    if (out.length >= 2) break;
  }
  return out;
}

/** The verified result(s) for one event, or [] while loading / none. */
export function useEventResult(ev: EventLike | null, today: string): AgentResult[] {
  const { data } = useEventResults();
  if (!ev || !data) return [];
  return matchEventResults(ev, data, today);
}
