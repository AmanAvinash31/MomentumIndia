/**
 * Tally API binding (v1.4.186 §11).
 *
 * The homepage tally is bound to the same API source the Legacy page
 * uses — GET /api/medals/overview, whose `overview` rows carry the
 * per-Games totals — with the same fallback behaviour: when the API
 * is unavailable (or a row is missing) the verified in-code datasets
 * supply the splits (edition sums for Olympics/Commonwealth, the
 * TALLYALL all-time row for the Asian Games — see inCodeTallySplits).
 *
 * One guard the Legacy page does NOT have, because the displayed
 * total must not change: the API's DB rows are stale for Glasgow
 * 2026 — the DB's Commonwealth editions sum to 563, grand 1,468
 * (verified 7 Dec 2026 from data.db: asian 864, commonwealth 563,
 * olympics 41). The pinned canonical splits are 41 / 864 / 602 =
 * 1,507, and an API row that disagrees with them never reaches the
 * display — the in-code datasets win instead. The displayed total
 * stays 1,507 either way; no cascade, no total changes.
 */
import { CWG, OLY, TALLY_ALL_ASIAN, sumEditions, total } from "@/data";

/** The pinned canonical splits (medals-canonical.ts): 41 / 864 / 602 = 1,507. */
export const CANONICAL_TALLY = {
  olympics: 41,
  asianGames: 864,
  commonwealthGames: 602,
  total: 1507,
} as const;

export type TallySplits = {
  olympics: number;
  asianGames: number;
  commonwealthGames: number;
  total: number;
};

/** One row of the /api/medals/overview `overview` array. */
export type MedalsOverviewRow = {
  key: string;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
};

/** The splits from the verified in-code datasets (the fallback) —
 * the same fallback the Legacy page uses: edition sums for the
 * Olympics and Commonwealth Games, and the TALLYALL all-time table
 * row for the Asian Games (204 / 266 / 394 = 864) — NOT the Asian
 * edition rows, which sum to 863 (the known 863-vs-864 wrinkle). */
export function inCodeTallySplits(): TallySplits {
  const olympics = total(sumEditions(OLY));
  const asianGames =
    TALLY_ALL_ASIAN[2] + TALLY_ALL_ASIAN[3] + TALLY_ALL_ASIAN[4];
  const commonwealthGames = total(sumEditions(CWG));
  return {
    olympics,
    asianGames,
    commonwealthGames,
    total: olympics + asianGames + commonwealthGames,
  };
}

/**
 * Resolve the splits to display. The API rows win only when all three
 * match the pinned canonical splits; anything else (missing rows, a
 * stale DB total) falls back to the in-code datasets, so the displayed
 * total is always 1,507.
 */
export function resolveTallySplits(
  apiOverview?: MedalsOverviewRow[] | null,
): TallySplits {
  const fallback = inCodeTallySplits();
  if (!apiOverview?.length) return fallback;
  const byKey = new Map(apiOverview.map((r) => [r.key, r.total]));
  const olympics = byKey.get("oly");
  const asianGames = byKey.get("asian");
  const commonwealthGames = byKey.get("cwg");
  if (
    olympics === undefined ||
    asianGames === undefined ||
    commonwealthGames === undefined
  )
    return fallback;
  if (
    olympics !== CANONICAL_TALLY.olympics ||
    asianGames !== CANONICAL_TALLY.asianGames ||
    commonwealthGames !== CANONICAL_TALLY.commonwealthGames
  )
    return fallback;
  return {
    olympics,
    asianGames,
    commonwealthGames,
    total: olympics + asianGames + commonwealthGames,
  };
}
