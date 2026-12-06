/**
 * v1.4.124 — all-athletes roster data layer (tests-only entry point).
 *
 * Thin wrapper over `athletes-all-core.ts`: this module imports the 2.2 MB
 * `athletes-all.json` and builds the ROSTER / MERGED_ATHLETES constants.
 * It is imported by TESTS ONLY. The app must never import it (or anything
 * that imports it) — the app fetches the same JSON at runtime as a static
 * asset (`client/public/athletes-all.json`, byte-identical — a batch-2
 * test asserts this) and merges via `athletes-all-loader.ts`. See the core
 * module header for the loading decision, the resolved primary-sport rule
 * and the verified-medals rule.
 *
 * Data source: `athletes-all.json` in this directory, slimmed from
 * `~/workspace/athletes-all-roster/roster-extended.json` (3,618 rows; the
 * roster file itself is never edited). Slug disambiguation and the QID-row
 * fix are documented in `athletes-all-disambiguation.md` at the work-tree
 * root. Fields dropped in slimming: `match_method` only (roster-merge
 * provenance). Sport labels are normalised to canonical names (see the
 * disambiguation file); multi-sport lists are preserved as-is — the
 * primary-sport rule lives in the core module (`primarySport()`).
 *
 * CORRECTED FIGURES (batch 1 + the 26 Nov 2026 corrections + v1.4.125 + v1.4.164 backfill
 * photo flags): 3,619 rows (verified 2,245 / needs-check 1,374); 254
 * medallists with verified G/S/B counts; 1,097 photo-verified (57 after
 * the Suruchi / footballer-Manpreet corrections + 1,040 newly wired: 1,039
 * converted Commons photos + Pramod Bhagat pre-existing; John Pradeep
 * skipped; Suruchi's converted duplicate not shipped); 1,826 senior-team;
 * 100 chess GMs;
 * per-Games Olympics 1,086 / Paralympics 119 / Asian Games 1,717 /
 * Asian Para Games 120 / Commonwealth Games 727. Merged profile pages:
 * 3,630 = 3,619 roster rows + 11 site-only rows (3,623 people + 7 teams).
 */
import rosterData from "./athletes-all.json";
import { PEOPLE, findPerson, personalPhoto, type Person } from "./index";
import {
  mergeRoster,
  findMergedAthleteIn,
  mergedOnSiteAthletesIn,
  type RosterAthlete,
  type RosterCounts,
  type MergedAthlete,
} from "./athletes-all-core";

export type { RosterAthlete, RosterCounts, MergedAthlete };
export {
  sportsList,
  primarySport,
  allSports,
  verifiedMedalCount,
  isKnownMedallistWithUnverifiedCounts,
  gamesYears,
  capYears,
  fullerRosterName,
  mergeRoster,
} from "./athletes-all-core";

const data = rosterData as unknown as { counts: RosterCounts; rows: RosterAthlete[] };
export const ROSTER: RosterAthlete[] = data.rows;
export const ROSTER_COUNTS: RosterCounts = data.counts;

/** The 260 roster rows already on the site, keyed by their site slug. */
export const ON_SITE_ROSTER: RosterAthlete[] = ROSTER.filter((r) => r.on_site);

/**
 * The unified athlete list: all 3,619 roster rows, plus the 10 existing
 * site rows with no roster match (7 team entries + 3 persons) preserved
 * exactly as they are on the site today. See `mergeRoster` in the core
 * module for the merge rules.
 */
export const MERGED_ATHLETES: MergedAthlete[] = mergeRoster(ROSTER, PEOPLE, personalPhoto);

export const findMergedAthlete = (slug: string): MergedAthlete | undefined =>
  findMergedAthleteIn(MERGED_ATHLETES, slug);

/** The 260 on-site athletes, merged (site record wins, roster attached). */
export const mergedOnSiteAthletes = (): MergedAthlete[] => mergedOnSiteAthletesIn(MERGED_ATHLETES);

/** Look up the site's existing record for a roster row, if it has one. */
export const sitePersonFor = (r: RosterAthlete): Person | undefined =>
  r.on_site && r.site_slug ? findPerson(r.site_slug) : undefined;
