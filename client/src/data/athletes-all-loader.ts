/**
 * v1.4.124 batch 2 — runtime roster loader (static JSON asset).
 *
 * Loading decision (b): the roster ships as a static JSON file under
 * `client/public/athletes-all.json` (byte-identical to the source of truth
 * `client/src/data/athletes-all.json` — a batch-2 test asserts this) and
 * is fetched at runtime on athlete routes ONLY, when a profile is not
 * already served by the static PEOPLE index. Rationale: read-only dataset,
 * changes only per patch; separately cacheable; zero JS parse cost; no new
 * server code. This module imports NO JSON — the athletes route chunk
 * must stay near its 58,510 B baseline. (The public copy is NOT cached by
 * the service worker: sw.js caches only /assets/, /img/ and /fonts/.)
 *
 * Fetch failure is the caller's to render honestly (never a blank page):
 * `loadRoster()` rejects, and the cached promise is cleared so a retry
 * actually refetches instead of replaying the failure.
 */
import { PEOPLE, personalPhoto } from "./index";
import {
  mergeRoster,
  findMergedAthleteIn,
  type MergedAthlete,
  type RosterAthlete,
  type RosterCounts,
} from "./athletes-all-core";

/** The public URL of the roster asset, served from the site root. */
export const ROSTER_ASSET_URL = "/athletes-all.json";

export interface RosterFile {
  counts: RosterCounts;
  rows: RosterAthlete[];
}

let rosterPromise: Promise<RosterFile> | null = null;
let mergedPromise: Promise<MergedAthlete[]> | null = null;

export function loadRoster(): Promise<RosterFile> {
  if (!rosterPromise) {
    rosterPromise = fetch(ROSTER_ASSET_URL)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Athlete directory failed to load (${res.status})`);
        const data = (await res.json()) as RosterFile;
        if (!data || !Array.isArray(data.rows)) throw new Error("Athlete directory is malformed");
        return data;
      })
      .catch((err: unknown) => {
        // A failed load must not poison the cache: a retry refetches.
        rosterPromise = null;
        mergedPromise = null;
        throw err;
      });
  }
  return rosterPromise;
}

export function loadMergedAthletes(): Promise<MergedAthlete[]> {
  if (!mergedPromise) {
    mergedPromise = loadRoster().then(({ rows }) => mergeRoster(rows, PEOPLE, personalPhoto));
  }
  return mergedPromise;
}

export async function findRosterAthlete(slug: string): Promise<MergedAthlete | undefined> {
  const merged = await loadMergedAthletes();
  return findMergedAthleteIn(merged, slug);
}
