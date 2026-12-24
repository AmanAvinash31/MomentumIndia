/**
 * Medal-scope definitions (v1.4.189, dataset validation #3 / #4 / #9).
 *
 * The site used to share one bare label — "total medals" — across
 * three different things: a nation's medals at a Games edition
 * (one entry per medal event, a team gold counting once), an
 * athlete's career medal entries, and an athlete's all-format
 * career total. The qualified names below are the fix: every API
 * medal total now carries its kind, and the two scopes that were
 * previously a single unscoped count are computed from data that
 * already exists.
 *
 * Pure: no imports, no database access.
 */

/** One Games-edition row, as stored in medal_editions. */
export interface EditionRowLike {
  status: string;
  total: number;
}

/**
 * Edition counts, split four ways (validation #3). The
 * definitions, stated once so every surface can share them:
 * - editions_held: editions that took place (status concluded or
 *   dnp — "did not participate" still means the Games happened).
 * - editions_india_participated: editions India took part in
 *   (status concluded).
 * - editions_with_medals: concluded editions where India won at
 *   least one medal (total > 0).
 * - editions_in_dataset: every row in the table, including the
 *   upcoming placeholders — the 21st Asian row is the 2030 Doha
 *   placeholder (status upcoming, 0 medals), so it counts here
 *   and nowhere else.
 * No total is asserted here: the Asian 864 figure is unresolved
 * (DB Hangzhou 107 vs settled code 106), so callers assert
 * consistency between surfaces, never the 864 figure.
 */
export interface EditionCounts {
  editions_held: number;
  editions_india_participated: number;
  editions_with_medals: number;
  editions_in_dataset: number;
}

export function editionCounts(rows: EditionRowLike[]): EditionCounts {
  let held = 0;
  let participated = 0;
  let withMedals = 0;
  for (const r of rows) {
    if (r.status === "concluded" || r.status === "dnp") held += 1;
    if (r.status === "concluded") {
      participated += 1;
      if (r.total > 0) withMedals += 1;
    }
  }
  return {
    editions_held: held,
    editions_india_participated: participated,
    editions_with_medals: withMedals,
    editions_in_dataset: rows.length,
  };
}

/** The qualified kind of a medal total, for API labels (#4). */
export const MEDAL_TOTAL_KINDS = {
  /** India's medals at Games editions: one entry per medal event. */
  nationalEvent: "national event-medal total — India's medals at Games editions, one entry per medal event (a team gold counts once), not per athlete",
  /** One athlete's career medals, as listed in their profile. */
  athleteEntries: "athlete medal entries — career medals listed in this athlete's profile record",
  /** The live results feed's reported medals for one Games. */
  reportedFeed: "reported medal entries — medals reported by the results feed for this Games, not yet a verified edition total",
} as const;

/** A gold / silver / bronze split with its total. */
export interface MedalSplit {
  G: number;
  S: number;
  B: number;
  total: number;
}

const emptySplit = (): MedalSplit => ({ G: 0, S: 0, B: 0, total: 0 });

/** Scopes an athlete's career medals can be split into (#9). */
export type MedalScope = "three_games" | "paralympic" | "world_championships" | "other";

export interface ScopedAthleteMedals {
  three_games: MedalSplit;
  paralympic: MedalSplit;
  world_championships: MedalSplit;
  other: MedalSplit;
  /** Every medal entry in the career record, across all scopes. */
  all_formats: MedalSplit;
  /**
   * Medal entries the stored medals_g/s/b total counts that the
   * career record does not list (e.g. the men's hockey team's
   * stored 15 vs 4 listed entries). Never invented, never split.
   */
  unscoped_entries: number;
}

/**
 * Which scope a career entry's `games` value belongs to. The three
 * Games are the Olympics, Asian Games and Commonwealth Games.
 * Paralympic first: "Paralympics" contains "Olympic", so the order
 * matters. A missing or unrecognised value falls in "other" — it
 * is still a career entry, just not a classifiable one.
 */
export function scopeOfGames(games: string | null | undefined): MedalScope {
  const g = (games ?? "").trim().toLowerCase();
  if (/paralympic|para games|asian para/.test(g)) return "paralympic";
  if (/olympic|asian games|commonwealth/.test(g)) return "three_games";
  if (/world/.test(g)) return "world_championships";
  return "other";
}

export interface CareerMedalEntry {
  games?: string | null;
  medal?: string | null;
}

/**
 * Scoped medal totals for one athlete (validation #9), computed
 * from the career record that already exists (career_json entries
 * carry `games` + `medal`). The stored medals_g/s/b total is the
 * authority for the headline count; the scoped split is derived
 * from the listed entries, and any gap between the two is
 * reported as unscoped_entries — never split by guessing.
 */
export function scopedAthleteMedals(
  career: CareerMedalEntry[] | null | undefined,
  tableTotals: { G: number; S: number; B: number },
): ScopedAthleteMedals {
  const scoped: ScopedAthleteMedals = {
    three_games: emptySplit(),
    paralympic: emptySplit(),
    world_championships: emptySplit(),
    other: emptySplit(),
    all_formats: emptySplit(),
    unscoped_entries: 0,
  };
  const entries = Array.isArray(career) ? career : [];
  let listed = 0;
  for (const e of entries) {
    const m = (e?.medal ?? "").toUpperCase();
    if (m !== "G" && m !== "S" && m !== "B") continue;
    const scope = scopeOfGames(e?.games);
    scoped[scope][m] += 1;
    scoped[scope].total += 1;
    scoped.all_formats[m] += 1;
    scoped.all_formats.total += 1;
    listed += 1;
  }
  const tableTotal = (tableTotals.G || 0) + (tableTotals.S || 0) + (tableTotals.B || 0);
  scoped.unscoped_entries = Math.max(0, tableTotal - listed);
  return scoped;
}
