/**
 * v1.4.124 batch 3 — AthletesIndex rebuild on the merged roster.
 *
 * Covers: the merged list is the directory (3,630), the sport filter
 * matches ANY listed sport, the medallist filter definition (verified
 * career tally OR verified roster count OR known medallist with counts
 * still being verified — and never an unverified 0-count row), the
 * senior-team and chess-GM filters, the Games filter including
 * Paralympics / Asian Para Games, and the counts copy fixes (no
 * "with medals" claim for the full directory, no hardcoded "140").
 *
 * The filter behaviour is tested through the same pure helpers the
 * index uses (mergedAthleteSports / isMergedMedallist from
 * athletes-all-core.ts, personGames from the data layer), applied to
 * the real merged list — plus source assertions on athletes.tsx for
 * the copy, testids and data source, since the component itself is
 * only rendered in the browser.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  ROSTER,
  MERGED_ATHLETES,
  findMergedAthlete,
} from "@/data/athletes-all";
import {
  mergedAthleteSports,
  isMergedMedallist,
  displayMedals,
  verifiedMedalCount,
  isKnownMedallistWithUnverifiedCounts,
  allSports,
} from "@/data/athletes-all-core";
import { personMedals, personGames } from "@/data/index";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

// The exact predicates AthletesIndex applies (same helpers, same order).
const bySport = (sport: string) => MERGED_ATHLETES.filter((m) => mergedAthleteSports(m).includes(sport));
const byGames = (games: string) => MERGED_ATHLETES.filter((m) => personGames(m).includes(games));
const seniorTeam = MERGED_ATHLETES.filter((m) => !!m.roster?.senior_teams);
const medallists = MERGED_ATHLETES.filter((m) => isMergedMedallist(m));
const chessGms = MERGED_ATHLETES.filter((m) => m.roster?.chess_gm === true);

describe("v1.4.124 batch 3 — merged list is the directory", () => {
  it("the merged list has 3,630 athletes and teams", () => {
    expect(MERGED_ATHLETES.length).toBe(3630);
    expect(ROSTER.length).toBe(3619);
    // 3,623 people + 7 teams.
    expect(MERGED_ATHLETES.filter((m) => m.isTeam).length).toBe(7);
    expect(new Set(MERGED_ATHLETES.map((m) => m.slug)).size).toBe(3630);
  });

  it("sport options are the union of all listed sports, sorted", () => {
    const set = new Set<string>();
    for (const m of MERGED_ATHLETES) for (const s of mergedAthleteSports(m)) set.add(s);
    const options = [...set].sort((a, b) => a.localeCompare(b));
    expect(options).toEqual([...options].sort((a, b) => a.localeCompare(b)));
    // A second-listed sport is a real option, not just primaries.
    expect(options).toContain("Para Badminton");
    expect(options).toContain("Freestyle Wrestling");
    expect(options.length).toBeGreaterThan(80);
  });
});

describe("v1.4.124 batch 3 — sport filter matches ANY listed sport", () => {
  it("a multi-sport roster athlete matches on their second sport", () => {
    // Abhijeet Sakhuja: roster sport "Badminton; Para Badminton" —
    // primary Badminton, second sport Para Badminton.
    const m = findMergedAthlete("abhijeet-sakhuja")!;
    expect(m.roster?.sport).toBe("Badminton; Para Badminton");
    expect(mergedAthleteSports(m)).toEqual(["Badminton", "Para Badminton"]);
    expect(m.sport).toBe("Badminton");
    // A primary-only filter would miss him here; the ANY-sport filter must not.
    expect(bySport("Para Badminton")).toContainEqual(m);
    expect(bySport("Badminton")).toContainEqual(m);
  });

  it("an on-site multi-sport athlete lists the site sport first, then the roster labels", () => {
    const m = findMergedAthlete("sushil-kumar")!;
    expect(mergedAthleteSports(m)).toEqual(["Wrestling", "Freestyle Wrestling"]);
    expect(allSports(m.roster!, "Wrestling")).toEqual(["Wrestling", "Freestyle Wrestling"]);
    expect(bySport("Freestyle Wrestling")).toContainEqual(m);
  });

  it("a site-only row (no roster) lists just its site sport", () => {
    const siteOnly = MERGED_ATHLETES.find((m) => m.roster === null && m.sport)!;
    expect(siteOnly).toBeDefined();
    expect(mergedAthleteSports(siteOnly)).toEqual([siteOnly.sport]);
  });

  it("an empty-sport row lists no sports and never a guessed one", () => {
    const empty = MERGED_ATHLETES.find((m) => m.roster && m.roster.sport === "")!;
    expect(empty).toBeDefined();
    expect(mergedAthleteSports(empty)).toEqual([]);
  });
});

describe("v1.4.124 batch 3 — medallist filter", () => {
  it("includes a site athlete with a verified career tally", () => {
    const neeraj = findMergedAthlete("neeraj-chopra")!;
    const medals = personMedals(neeraj);
    expect(medals.G + medals.S + medals.B).toBeGreaterThan(0);
    expect(isMergedMedallist(neeraj)).toBe(true);
    expect(medallists).toContainEqual(neeraj);
  });

  it("includes a roster-only medallist whose count is verified but whose site career is empty", () => {
    // Vipraj Nigam: career [] (roster skeleton), verified 1 gold.
    const vipraj = findMergedAthlete("vipraj-nigam")!;
    expect(personMedals(vipraj)).toEqual({ G: 0, S: 0, B: 0 });
    expect(verifiedMedalCount(vipraj.roster!)).toEqual({ g: 1, s: 0, b: 0 });
    expect(isMergedMedallist(vipraj)).toBe(true);
    expect(medallists).toContainEqual(vipraj);
  });

  it("includes a known medallist whose counts are still being verified", () => {
    // A. B. Subbaiah: no verified source, but the roster knows he is a
    // medallist — so the filter keeps him while no count is ever shown.
    const subbaiah = findMergedAthlete("a-b-subbaiah")!;
    expect(verifiedMedalCount(subbaiah.roster!)).toBeNull();
    expect(isKnownMedallistWithUnverifiedCounts(subbaiah.roster!)).toBe(true);
    expect(personMedals(subbaiah)).toEqual({ G: 0, S: 0, B: 0 });
    expect(isMergedMedallist(subbaiah)).toBe(true);
    expect(medallists).toContainEqual(subbaiah);
  });

  it("excludes unverified 0-count rows — a 0 is never treated as a medal fact", () => {
    // Aakash Chopra: senior-only cricketer, no verified count, not a
    // known medallist — 0/0/0 unverified.
    const aakash = findMergedAthlete("aakash-chopra")!;
    expect(verifiedMedalCount(aakash.roster!)).toBeNull();
    expect(isKnownMedallistWithUnverifiedCounts(aakash.roster!)).toBe(false);
    expect(personMedals(aakash)).toEqual({ G: 0, S: 0, B: 0 });
    expect(isMergedMedallist(aakash)).toBe(false);
    expect(medallists).not.toContainEqual(aakash);
    // The filter is a real subset: it keeps medallists and drops the rest.
    expect(medallists.length).toBeGreaterThan(0);
    expect(medallists.length).toBeLessThan(MERGED_ATHLETES.length);
  });
});

describe("v1.4.124 batch 3 — index medal triplet (displayMedals)", () => {
  it("returns the career tally for an on-site medallist", () => {
    // Neeraj: the site career tally is verified and non-zero, so it wins.
    const neeraj = findMergedAthlete("neeraj-chopra")!;
    const medals = displayMedals(neeraj);
    expect(medals).toEqual(personMedals(neeraj));
    expect(medals!.G + medals!.S + medals!.B).toBeGreaterThan(0);
  });

  it("returns the verified roster count for a medallist with an empty career", () => {
    // Vipraj Nigam: career [] (roster skeleton) so personMedals is 0/0/0,
    // but the roster verifies 1 gold — the card must show 1/0/0, never 0.
    const vipraj = findMergedAthlete("vipraj-nigam")!;
    expect(personMedals(vipraj)).toEqual({ G: 0, S: 0, B: 0 });
    expect(displayMedals(vipraj)).toEqual({ G: 1, S: 0, B: 0 });
  });

  it("returns null for an unverified 0/0/0 row — no triplet is shown", () => {
    // Aakash Chopra: senior-only cricketer, no verified count, not a
    // known medallist — a 0/0/0 must never render as a verified fact.
    const aakash = findMergedAthlete("aakash-chopra")!;
    expect(personMedals(aakash)).toEqual({ G: 0, S: 0, B: 0 });
    expect(displayMedals(aakash)).toBeNull();
  });

  it("returns null for a known medallist whose counts are still being verified", () => {
    // A. B. Subbaiah: the roster knows he is a medallist but the G/S/B
    // counts are unverified — the profile says "Medal record being
    // verified" and the index shows no triplet.
    const subbaiah = findMergedAthlete("a-b-subbaiah")!;
    expect(isKnownMedallistWithUnverifiedCounts(subbaiah.roster!)).toBe(true);
    expect(displayMedals(subbaiah)).toBeNull();
  });
});

describe("v1.4.124 batch 3 — senior-team and chess-GM filters", () => {
  it("senior-team filter keeps exactly the 1,826 senior-team players", () => {
    expect(seniorTeam.length).toBe(1826);
    expect(ROSTER.filter((r) => r.senior_teams).length).toBe(1826);
    expect(seniorTeam).toContainEqual(findMergedAthlete("aakash-chopra")!);
    expect(seniorTeam).not.toContainEqual(findMergedAthlete("abhijeet-sakhuja")!);
    expect(seniorTeam).not.toContainEqual(findMergedAthlete("neeraj-chopra")!);
  });

  it("chess-GM filter keeps exactly the 100 grandmasters", () => {
    expect(chessGms.length).toBe(100);
    expect(ROSTER.filter((r) => r.chess_gm).length).toBe(100);
    expect(chessGms).toContainEqual(findMergedAthlete("aarav-dengla")!);
    expect(chessGms).not.toContainEqual(findMergedAthlete("neeraj-chopra")!);
    expect(chessGms).not.toContainEqual(findMergedAthlete("aakash-chopra")!);
  });
});

describe("v1.4.124 batch 3 — Games filter includes the Para Games", () => {
  it("Paralympics matches roster Paralympians", () => {
    const para = byGames("Paralympics");
    // v1.4.124 batch 3 defect 1 fix: the merge now UNIONS the roster's
    // verified Games labels into an on-site record (site games first,
    // then roster-only labels), so the merged index shows all 119 roster
    // Paralympians. (Before the fix this was 118: the site record won
    // wholesale and dropped the roster label.) Kumar Nitesh no longer
    // merges onto a site record at all — the v1.4.164 fix-up gave his
    // roster row its own slug 'kumar-nitesh', so his merged record is
    // roster-only and carries the roster's "Paralympics" label directly.
    expect(para.length).toBe(119);
    // Kumar Nitesh merges onto his own slug "kumar-nitesh".
    const nitesh = findMergedAthlete("kumar-nitesh")!;
    expect(nitesh.roster?.slug).toBe("kumar-nitesh");
    expect(personGames(nitesh)).toContain("Paralympics");
    expect(para).toContainEqual(nitesh);
    expect(para).toContainEqual(findMergedAthlete("abhishek-chamoli")!);
    expect(para).not.toContainEqual(findMergedAthlete("aakash-chopra")!);
    expect(personGames(findMergedAthlete("abhishek-chamoli")!)).toContain("Paralympics");
  });

  it("Asian Para Games matches roster Asian Para Games athletes", () => {
    const asianPara = byGames("Asian Para Games");
    // Same defect-1 fix: 120, not 118 — Parveen regains the roster's
    // "Asian Para Games" label alongside her site label, and Kumar
    // Nitesh carries it on his roster-only record (v1.4.164 fix-up:
    // his row no longer claims the wrestler's site slug).
    expect(asianPara.length).toBe(120);
    expect(personGames(findMergedAthlete("kumar-nitesh")!)).toContain("Asian Para Games");
    expect(personGames(findMergedAthlete("parveen")!)).toContain("Asian Para Games");
    expect(personGames(findMergedAthlete("parveen")!)).toContain("World Championships");
    expect(asianPara).toContainEqual(findMergedAthlete("abhijeet-sakhuja")!);
    expect(asianPara).not.toContainEqual(findMergedAthlete("neeraj-chopra")!);
  });

  it("the existing Games options still work (Olympics, World Championships)", () => {
    expect(byGames("Olympics")).toContainEqual(findMergedAthlete("neeraj-chopra")!);
    expect(byGames("World Championships")).toContainEqual(findMergedAthlete("neeraj-chopra")!);
  });
});

describe("v1.4.124 batch 3 — index copy and data source", () => {
  const src = read("client/src/pages/athletes.tsx");
  const indexSrc = src.slice(0, src.indexOf("export function AthleteProfile"));

  it("the index loads the merged roster, not the capped list API", () => {
    expect(indexSrc).toContain("loadMergedAthletes");
    expect(indexSrc).not.toContain("limit=200");
    expect(indexSrc).not.toContain("mergeAthletes(");
    expect(indexSrc).not.toContain("telemetry_source");
    expect(indexSrc).toContain("button-retry-athletes");
    expect(indexSrc).toContain("couldn&rsquo;t be loaded");
  });

  it("the heading and dek describe the full directory, computed never hardcoded", () => {
    expect(indexSrc).toContain("India's athletes");
    expect(indexSrc).not.toContain("India's medallists");
    // v1.4.188 (B): the count is gated on athletesLoading so the hero
    // shows a skeleton while loading — still computed, never hardcoded.
    expect(indexSrc).toContain("{athletesLoading ? heroLoadingValue : athletesList.length} athletes and teams — every Indian who represented India at the Olympics, Paralympics, Asian Games, Asian Para Games or Commonwealth Games, plus senior national-team players and chess grandmasters.");
    expect(indexSrc).toContain("Athletes and teams");
    expect(indexSrc).toContain('label="more athletes"');
  });

  it("no 'with medals' claim for the full directory and no hardcoded count anywhere in the file", () => {
    expect(src).not.toContain("with medals");
    expect(src).not.toContain("140 athletes");
    expect(src).not.toMatch(/\b140\b/);
    expect(src).not.toContain(">Medallists</dt>");
    expect(src).not.toContain("more medallists");
  });

  it("the medal-counts paragraph is honest for the whole directory", () => {
    expect(indexSrc).toContain("Medal counts shown on each profile are verified counts");
    expect(indexSrc).toContain("Where a record is still being verified, no count is shown.");
    expect(indexSrc).toContain("The Legacy explorer counts individual medals at the three Games only.");
  });

  it("the source line is the static merged-directory source, not API telemetry", () => {
    expect(indexSrc).toContain("Source: Wikidata &amp; Wikipedia medal tables; site records from IOA &amp; SAI");
    expect(indexSrc).not.toContain("telemetry");
  });

  it("all filter controls carry their testids, old and new", () => {
    for (const testid of [
      "input-athlete-search",
      "select-athlete-sport",
      "select-athlete-games",
      "select-athlete-gender",
      "select-athlete-senior",
      "select-athlete-medallist",
      "select-athlete-gm",
      "button-reset-filters",
    ]) {
      expect(indexSrc).toContain(`data-testid="${testid}"`);
    }
    expect(indexSrc).toContain("<option>Paralympics</option>");
    expect(indexSrc).toContain("<option>Asian Para Games</option>");
    expect(indexSrc).toContain("<option>World Championships</option>");
  });

  it("pagination stays at 20 per page", () => {
    expect(indexSrc).toContain("const PAGE_SIZE = 20;");
  });

  it("index cards and rows show a medal triplet only via displayMedals, never personMedals 0/0/0", () => {
    // v1.4.124 batch 3 defect 2: personMedals is 0/0/0 for every roster
    // skeleton, and MedalTriplet renders the numbers — so the old card/row
    // render displayed a literal "0 · 0 · 0". Cards and rows now render
    // the triplet only when displayMedals returns a count, and nothing in
    // the medal slot otherwise. (personMedals still legitimately feeds the
    // directory totals strip above the cards, and the profile's similar
    // list below the index — neither is a card/row render.)
    expect(indexSrc).toContain("displayMedals(p)");
    expect(indexSrc).toContain("dm && <MedalTriplet");
    expect(indexSrc).not.toContain("g={m.G}");
  });
});
