/**
 * Schedule / leagues data logic (v1.4.188 §189.2).
 *
 * Pure functions over fixture rows — no database access here, so the
 * grouping, filtering and league roll-ups are unit-testable without
 * a DB. The HTTP layer (server/routes-schedule.ts) reads the rows
 * through `live.allFixtures()` in server/storage.ts and hands them
 * to these builders.
 *
 * What backs it (behaviour check, 7 Dec 2026, shipped data.db):
 * - There is NO leagues table. A league is the `league` value on a
 *   fixtures row. The ingest schema (server/routes-live.ts FixtureIn)
 *   admits four slugs: isl, pkl, hil, whil.
 * - The fixtures table holds 21 rows, all ISL, all dated Oct 2026:
 *   17 seeded rows spelled `isl` and 4 ingested rows spelled
 *   `Indian Super League` (the TheSportsDB provider writes the full
 *   name — server/providers/thesportsdb.ts:54,99,114). The two
 *   spellings are ONE league; the alias map below normalises them at
 *   read time only, so the known "4 of 21 fixtures dropped" split
 *   does not leak into the new APIs. No rows are rewritten.
 * - No fixture is dated after 31 Oct 2026, so there are no upcoming
 *   fixtures right now; the endpoints say so honestly instead of
 *   inventing a next fixture.
 * - Fixtures carry no sport column; sport is derived from the league
 *   slug (the four leagues are single-sport competitions).
 * - Fixtures carry no per-row confidence value anywhere in the tree
 *   (confidence lives only in the events-watcher's alert flow,
 *   server/events-storage.ts), so no per-row value is invented:
 *   the responses carry confidence "reported" instead — a property
 *   of the whole feed (v1.4.184 §20, reported_only), applied by
 *   feedRowProvenance in shared/provenance.ts — plus the real
 *   provenance per row: ingested_at (COALESCE with created) and
 *   source / source_url where the row stores them (v1.4.189).
 */

import { todayIst, toIso8601Utc } from "../shared/time-ist";
import { renderFixtureScore } from "../shared/score-templates";
import { feedRowProvenance } from "../shared/provenance";

export interface FixtureRow {
  id: number;
  league: string;
  date: string; // YYYY-MM-DD, IST calendar date as announced
  time: string | null;
  home: string;
  away: string;
  venue: string | null;
  home_score: number | null;
  away_score: number | null;
  status: string;
  score_json?: string | null;
  source?: string | null;
  source_url?: string | null;
  ingested_at?: string | null;
  ext_id?: string | null;
}

export interface LeagueMeta {
  slug: string;
  name: string;
  sport: string;
}

/**
 * The four leagues the results-feed ingest admits (FixtureIn enum,
 * server/routes-live.ts). Names are the leagues' own names as the
 * site already uses them (client/src/pages/live.tsx tabs and
 * client/src/data/live.ts): Indian Super League, Pro Kabaddi League,
 * Hockey India League; WHIL is the Women's Hockey India League
 * (inaugural season Jan 2025, Odisha Warriors champions).
 */
export const KNOWN_LEAGUES: LeagueMeta[] = [
  { slug: "isl", name: "Indian Super League", sport: "football" },
  { slug: "pkl", name: "Pro Kabaddi League", sport: "kabaddi" },
  { slug: "hil", name: "Hockey India League", sport: "hockey" },
  { slug: "whil", name: "Women's Hockey India League", sport: "hockey" },
];

/** Fixture-row league spellings that mean the same league. */
export const LEAGUE_ALIASES: Record<string, string> = {
  "indian super league": "isl",
};

export const NO_UPCOMING_NOTE = "No upcoming fixtures in the current feed.";
export const NO_FIXTURES_NOTE = "No fixtures in the current feed.";

/** Normalise a stored league value to its canonical slug. */
export function normalizeLeagueSlug(raw: string | null | undefined): string {
  if (!raw) return "";
  const key = String(raw).trim().toLowerCase();
  return LEAGUE_ALIASES[key] ?? key;
}

export function leagueMetaFor(slug: string): LeagueMeta | null {
  const norm = normalizeLeagueSlug(slug);
  return KNOWN_LEAGUES.find((l) => l.slug === norm) ?? null;
}

export function isKnownLeagueSlug(slug: string): boolean {
  return leagueMetaFor(slug) !== null;
}

/** The public fixture shape: normalised league + rendered score.
 * v1.4.189: every fixture carries its feed provenance — confidence
 * "reported" (the whole feed is reported-only, v1.4.184 §20) and,
 * where the row stores a source, the provenance object with it.
 * The flat source / source_url / ingested_at fields stay exactly
 * as before, so existing readers are unaffected. */
export function publicFixture(row: FixtureRow): Record<string, unknown> {
  const slug = normalizeLeagueSlug(row.league);
  const meta = leagueMetaFor(slug);
  const score = renderFixtureScore({
    status: row.status,
    home_score: row.home_score,
    away_score: row.away_score,
    score_json: row.score_json ?? null,
  });
  return {
    id: row.id,
    league: slug,
    league_name: meta?.name ?? row.league,
    sport: meta?.sport ?? null,
    date: row.date,
    time: row.time,
    home: row.home,
    away: row.away,
    venue: row.venue,
    home_score: row.home_score,
    away_score: row.away_score,
    status: row.status,
    score_json: row.score_json ?? null,
    score_display: score.display,
    score_format: score.format,
    source: row.source ?? null,
    source_url: row.source_url ?? null,
    /* v1.4.189 (#10): naive stored ingest time → ISO 8601 (UTC). */
    ingested_at: toIso8601Utc(row.ingested_at ?? null),
    ...feedRowProvenance(row),
  };
}

/** Newest ingest time across a set of rows (ingested_at, else null). */
export function freshestIngest(rows: FixtureRow[]): string | null {
  let best: string | null = null;
  for (const r of rows) {
    const t = r.ingested_at ?? null;
    if (t && (!best || t > best)) best = t;
  }
  return best;
}

export type ScheduleWindow = "today" | "tomorrow" | "week" | "all";

/** [from, to] IST dates (inclusive) for a schedule window. */
export function scheduleWindowBounds(window: ScheduleWindow, today: string = todayIst()): [string, string] {
  const addDays = (d: string, n: number): string => {
    const dt = new Date(`${d}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + n);
    return dt.toISOString().slice(0, 10);
  };
  switch (window) {
    case "today":
      return [today, today];
    case "tomorrow":
      return [addDays(today, 1), addDays(today, 1)];
    case "week":
      // True 7-day window (today + 6 days), the site's week rule.
      return [today, addDays(today, 6)];
    case "all":
      return ["0000-01-01", "9999-12-31"];
  }
}

export function parseScheduleWindow(raw: unknown): ScheduleWindow {
  return raw === "today" || raw === "tomorrow" || raw === "week" || raw === "all" ? raw : "week";
}

export interface ScheduleQuery {
  window: ScheduleWindow;
  sport?: string;
  league?: string;
  status?: string;
}

/** Apply the spec's schedule filters (window, sport, league, status). */
export function filterSchedule(rows: FixtureRow[], query: ScheduleQuery, today: string = todayIst()): FixtureRow[] {
  const [from, to] = scheduleWindowBounds(query.window, today);
  const league = query.league ? normalizeLeagueSlug(query.league) : null;
  const sport = query.sport ? query.sport.trim().toLowerCase() : null;
  const status = query.status ? query.status.trim().toLowerCase() : null;
  return rows
    .filter((r) => r.date >= from && r.date <= to)
    .filter((r) => !league || normalizeLeagueSlug(r.league) === league)
    .filter((r) => !sport || (leagueMetaFor(r.league)?.sport ?? "") === sport)
    .filter((r) => !status || r.status.toLowerCase() === status)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time ?? "") < (b.time ?? "") ? -1 : 1));
}

/** Group filtered fixtures by IST date, ascending. */
export function groupFixturesByDate(rows: FixtureRow[]): { date: string; fixtures: Record<string, unknown>[] }[] {
  const groups = new Map<string, FixtureRow[]>();
  for (const r of rows) {
    const list = groups.get(r.date) ?? [];
    list.push(r);
    groups.set(r.date, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, rs]) => ({ date, fixtures: rs.map(publicFixture) }));
}

export function buildScheduleResponse(rows: FixtureRow[], query: ScheduleQuery, today: string = todayIst()): Record<string, unknown> {
  const [from, to] = scheduleWindowBounds(query.window, today);
  const filtered = filterSchedule(rows, query, today);
  const dates = groupFixturesByDate(filtered);
  return {
    window: query.window,
    from,
    to,
    ...(query.sport ? { sport: query.sport } : {}),
    ...(query.league ? { league: normalizeLeagueSlug(query.league) } : {}),
    ...(query.status ? { status: query.status } : {}),
    dates,
    count: filtered.length,
    updated_at: freshestIngest(rows),
    ...(filtered.length === 0 ? { note: "No fixtures in the current feed for this window." } : {}),
  };
}

export interface LeagueSummary {
  slug: string;
  name: string;
  sport: string;
  fixture_count: number;
  upcoming_count: number;
  next_fixture: Record<string, unknown> | null;
  latest_result: Record<string, unknown> | null;
  source: string | null;
  updated_at: string | null;
  note?: string;
}

function leagueRows(rows: FixtureRow[], slug: string): FixtureRow[] {
  return rows.filter((r) => normalizeLeagueSlug(r.league) === slug);
}

export function buildLeagueSummary(rows: FixtureRow[], slug: string, today: string = todayIst()): LeagueSummary | null {
  const meta = leagueMetaFor(slug);
  if (!meta) return null;
  const mine = leagueRows(rows, slug).sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time ?? "") < (b.time ?? "") ? -1 : 1,
  );
  const upcoming = mine.filter((r) => r.date >= today && (r.status === "scheduled" || r.status === "live"));
  const finals = mine
    .filter((r) => r.status === "final")
    .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : (b.id ?? 0) - (a.id ?? 0)));
  const latest = finals[0] ?? null;
  const sources = [...new Set(mine.map((r) => r.source).filter(Boolean))] as string[];
  const summary: LeagueSummary = {
    slug: meta.slug,
    name: meta.name,
    sport: meta.sport,
    fixture_count: mine.length,
    upcoming_count: upcoming.length,
    next_fixture: upcoming[0] ? publicFixture(upcoming[0]) : null,
    latest_result: latest ? publicFixture(latest) : null,
    source: sources.length === 1 ? sources[0] : sources.length > 1 ? sources.join("; ") : null,
    updated_at: freshestIngest(mine),
  };
  if (upcoming.length === 0) summary.note = NO_UPCOMING_NOTE;
  return summary;
}

/**
 * Only leagues with real fixtures are listed (spec 189 item 2 §3);
 * a known league with no rows yet is not listed as an empty shell.
 */
export function buildLeaguesResponse(rows: FixtureRow[], today: string = todayIst()): Record<string, unknown> {
  const slugs = [...new Set(rows.map((r) => normalizeLeagueSlug(r.league)))].filter((s) => leagueMetaFor(s) !== null);
  const leagues = slugs
    .map((s) => buildLeagueSummary(rows, s, today))
    .filter((l): l is LeagueSummary => l !== null)
    .sort((a, b) => b.fixture_count - a.fixture_count);
  return {
    leagues,
    count: leagues.length,
    updated_at: freshestIngest(rows),
    ...(leagues.length === 0 ? { note: NO_FIXTURES_NOTE } : {}),
  };
}

export function buildLeagueDetail(rows: FixtureRow[], slug: string, today: string = todayIst()): Record<string, unknown> | null {
  const meta = leagueMetaFor(slug);
  if (!meta) return null;
  const mine = leagueRows(rows, slug).sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time ?? "") < (b.time ?? "") ? -1 : 1,
  );
  const summary = buildLeagueSummary(rows, slug, today)!;
  return {
    ...summary,
    fixtures: mine.map(publicFixture),
    ...(mine.length === 0 ? { note: NO_FIXTURES_NOTE } : {}),
  };
}

/* ---------- Major-event countdowns (v1.4.189, dataset validation
 * #22) ----------
 *
 * The Schedule page used to count down to the Asian Para Games
 * (18–24 Oct 2026) from a static client list with no lifecycle at
 * all, so once the Games ended the event still sat first at zero
 * days, reading as "upcoming". The lifecycle below is computed
 * server-side from dates, and a completed event is completed —
 * never upcoming at zero days.
 *
 * The titles / display dates / start times come from the same
 * COUNTDOWNS list the client already renders
 * (client/src/data/index.ts), imported by the route — one source
 * of truth for the event itself. Only the END dates live here,
 * keyed by exact title, because the client list carries no
 * structured end date (its display string "18 to 24 October
 * 2026" is not a date). Both end dates are the published ones
 * from the same list: Asian Para Games 18–24 Oct 2026, LA 2028
 * 14–30 Jul 2028. An entry with no start date (Ahmedabad 2030,
 * dates TBA) is "tba". An entry with a start date but no known
 * end date that has already started is "ongoing" with a note —
 * completion cannot be claimed without an end date. */

export type CountdownLifecycle = "upcoming" | "ongoing" | "completed" | "tba";

export interface CountdownEntryInput {
  t: string;
  where: string;
  d: string;
  at: string | null;
}

/** Published end dates (YYYY-MM-DD) for the dated COUNTDOWNS entries. */
export const COUNTDOWN_END_DATES: Record<string, string> = {
  "Asian Para Games": "2026-10-24",
  "Los Angeles 2028": "2028-07-30",
};

function dayDiff(a: string, b: string): number {
  return Math.round(
    (new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86400000,
  );
}

/** Lifecycle of one dated event against today (IST date). */
export function classifyCountdown(
  startDate: string | null,
  endDate: string | null,
  today: string,
): CountdownLifecycle {
  if (!startDate) return "tba";
  if (endDate) {
    if (today > endDate) return "completed";
    if (today >= startDate) return "ongoing";
    return "upcoming";
  }
  return today >= startDate ? "ongoing" : "upcoming";
}

export interface CountdownOut {
  title: string;
  where: string;
  dates_display: string;
  start_date: string | null;
  end_date: string | null;
  lifecycle: CountdownLifecycle;
  /** Days until the start (upcoming), 0 while ongoing, null when completed or TBA. */
  days_to_start: number | null;
  /** Days since the end (completed only), else null. */
  days_since_end: number | null;
  note?: string;
}

/** Classify every COUNTDOWNS entry for today. */
export function buildCountdownsResponse(
  entries: CountdownEntryInput[],
  today: string = todayIst(),
): Record<string, unknown> {
  const countdowns: CountdownOut[] = entries.map((e) => {
    const startDate = e.at ? e.at.slice(0, 10) : null;
    const endDate = COUNTDOWN_END_DATES[e.t] ?? null;
    const lifecycle = classifyCountdown(startDate, endDate, today);
    const out: CountdownOut = {
      title: e.t,
      where: e.where,
      dates_display: e.d,
      start_date: startDate,
      end_date: endDate,
      lifecycle,
      days_to_start:
        lifecycle === "upcoming" && startDate
          ? dayDiff(startDate, today)
          : lifecycle === "ongoing"
            ? 0
            : null,
      days_since_end: lifecycle === "completed" && endDate ? dayDiff(today, endDate) : null,
    };
    if (lifecycle === "ongoing" && !endDate) {
      out.note = "End date not published — shown as ongoing until the end date is known.";
    }
    if (lifecycle === "completed") {
      out.note = "Completed — no longer counted down to.";
    }
    return out;
  });
  return {
    today,
    countdowns,
    upcoming: countdowns.filter((c) => c.lifecycle === "upcoming").map((c) => c.title),
    completed: countdowns.filter((c) => c.lifecycle === "completed").map((c) => c.title),
  };
}
