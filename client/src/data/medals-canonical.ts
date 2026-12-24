/* Medal provenance (v1.4.184 §5).
 *
 * TOTALS ARE PINNED: 41 / 864 / 602 = 1,507 is the site's published
 * all-time figure. No cascade to 1,506 / 863 / 1,661 is applied here
 * (the v1.4.158 three-way call is still open with Aman).
 *
 * Verified against the site's own data (client/src/data/content.json,
 * checked 7 Dec 2026):
 * - Olympics 10 / 10 / 21 = 41 — sum of OLY_HISTORY edition rows.
 * - Asian Games 204 / 266 / 394 = 864 — the TALLYALL all-time table
 *   row for IND. See the reconciliation note below: the ASIAN_HISTORY
 *   edition rows sum to 863, one bronze short.
 * - Commonwealth Games 215 / 207 / 180 = 602 — sum of CWG_HISTORY
 *   edition rows.
 *
 * Para is SEPARATE and is NOT part of the 1,507: para medals are
 * counted at the Paralympic / Asian Para Games, not the three Games
 * above. Only per-edition para figures the site holds are listed
 * here. The checklist's "para 187" was searched for across the whole
 * tree and found NOWHERE — no all-time para total is published here,
 * and none is invented. */

export interface MedalSplit {
  gold: number;
  silver: number;
  bronze: number;
  total: number;
}

export interface GamesCount {
  games: string;
  short: string;
  split: MedalSplit;
  /** Where the count comes from, in the site's own data. */
  source: string;
  /** How the count was derived (edition rows summed, all-time table). */
  derivation: string;
}

const split = (gold: number, silver: number, bronze: number): MedalSplit => ({
  gold,
  silver,
  bronze,
  total: gold + silver + bronze,
});

export const MEDAL_COUNTS: {
  olympics: GamesCount;
  asianGames: GamesCount;
  commonwealthGames: GamesCount;
} = {
  olympics: {
    games: "Olympic Games",
    short: "Olympics",
    split: split(10, 10, 21),
    source: "OLY_HISTORY edition rows (content.json)",
    derivation: "Sum of every played Olympic edition, 1900–Paris 2024.",
  },
  asianGames: {
    games: "Asian Games",
    short: "Asian Games",
    split: split(204, 266, 394),
    source: "TALLYALL all-time table, IND row (content.json)",
    derivation: "The all-time Asian Games table, all 20 editions since New Delhi 1951.",
  },
  commonwealthGames: {
    games: "Commonwealth Games",
    short: "Commonwealth Games",
    split: split(215, 207, 180),
    source: "CWG_HISTORY edition rows (content.json)",
    derivation: "Sum of every played Commonwealth edition, 1934–Glasgow 2026.",
  },
};

export const ALL_TIME_TOTAL: MedalSplit = split(
  MEDAL_COUNTS.olympics.split.gold + MEDAL_COUNTS.asianGames.split.gold + MEDAL_COUNTS.commonwealthGames.split.gold,
  MEDAL_COUNTS.olympics.split.silver + MEDAL_COUNTS.asianGames.split.silver + MEDAL_COUNTS.commonwealthGames.split.silver,
  MEDAL_COUNTS.olympics.split.bronze + MEDAL_COUNTS.asianGames.split.bronze + MEDAL_COUNTS.commonwealthGames.split.bronze,
);

/** 41 + 864 + 602 = 1,507. */
export const ALL_TIME_TOTAL_NUMBER = 1507;

/** Reconciliation notes — the honest gaps, stated, not smoothed over. */
export const RECONCILIATION_NOTES: string[] = [
  "Asian Games: the ASIAN_HISTORY edition rows sum to 204 gold, 266 silver, 393 bronze — 863, one bronze short of the all-time table's 864. The canonical count uses the published all-time table (864). The one-bronze gap is the open 1,506 vs 1,507 wrinkle (v1.4.158); it is not resolved here and no edition row has been changed to close it.",
  "Team medals count once per event, not once per athlete — a team gold is one medal in these totals.",
  "Medals won by India at the Paralympics and Asian Para Games are counted separately (see PARA_COUNTS) and are NOT part of the 1,507.",
];

/** Para medals, separate from the 1,507 — per-edition figures only.
 * No all-time para total exists in the site's data: the checklist's
 * "para 187" was not found anywhere in the tree, so no such figure
 * is published here. */
export const PARA_COUNTS: { edition: string; split: MedalSplit; source: string }[] = [
  {
    edition: "Asian Para Games 2026, Aichi-Nagoya",
    split: split(30, 35, 49),
    source: "Site /para page and seo.ts — India finished 4th with 114 medals.",
  },
  {
    edition: "Asian Para Games 2022, Hangzhou",
    split: split(29, 31, 51),
    source: "data/live.ts APG.hangzhou — 111 medals.",
  },
];

export const CANONICAL_MEDAL_SUMMARY =
  "India has won 1,507 medals across the three Games: 41 at the Olympics, 864 at the Asian Games and 602 at the Commonwealth Games.";
