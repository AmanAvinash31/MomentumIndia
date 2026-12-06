/**
 * v1.4.124 batch 1 — data layer + slug disambiguation.
 * Does NOT touch v1-4-123.test.ts. No profile pages, index or sitemap
 * exist yet (batches 2/3); these tests cover the roster data file and
 * the merge module in isolation.
 */
import { describe, it, expect } from "vitest";
import {
  ROSTER,
  ROSTER_COUNTS,
  MERGED_ATHLETES,
  ON_SITE_ROSTER,
  findMergedAthlete,
  mergedOnSiteAthletes,
  verifiedMedalCount,
  isKnownMedallistWithUnverifiedCounts,
  primarySport,
  capYears,
  gamesYears,
  sitePersonFor,
} from "@/data/athletes-all";
import { PEOPLE, findPerson } from "@/data/index";

describe("v1.4.124 batch 1 — roster data file", () => {
  it("loads 3,619 rows (3,618 minus the Maharaja and the two bridge stub rows, plus the 4 v1.4.164 additions)", () => {
    expect(ROSTER.length).toBe(3619);
  });

  it("counts match the roster counts block", () => {
    expect(ROSTER_COUNTS.total_rows).toBe(3619);
    expect(ROSTER_COUNTS.on_site).toBe(260);
    expect(ROSTER_COUNTS.verified).toBe(2245);
    expect(ROSTER_COUNTS.needs_check).toBe(1374);
    expect(ROSTER_COUNTS.photo_verified).toBe(1097); // v1.4.125: 57 + 1,039 converted + Pramod Bhagat (Suruchi's converted file duplicates her already-wired photo)
    expect(ROSTER_COUNTS.medallists_with_counts).toBe(254);
    expect(ROSTER_COUNTS.chess_gms).toBe(100);
    expect(ROSTER_COUNTS.senior_team_players).toBe(1826);
    expect(ROSTER_COUNTS.per_games).toEqual({
      Olympics: 1086,
      Paralympics: 119,
      "Asian Games": 1717,
      "Asian Para Games": 120,
      "Commonwealth Games": 727,
    });
    // The counts block is internally consistent with the rows themselves.
    expect(ROSTER.filter((r) => r.on_site).length).toBe(260);
    expect(ROSTER.filter((r) => r.verification_status === "verified").length).toBe(2245);
    expect(ROSTER.filter((r) => r.verification_status === "needs-check").length).toBe(1374);
    expect(ROSTER.filter((r) => r.photo_verified).length).toBe(1097); // v1.4.125
    expect(ROSTER.filter((r) => r.medals_source !== "").length).toBe(254);
    expect(ROSTER.filter((r) => r.chess_gm).length).toBe(100);
    expect(ROSTER.filter((r) => r.senior_teams !== "").length).toBe(1826);
  });

  it("every slug is unique across all profile URLs", () => {
    const slugs = ROSTER.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(3619);
    const mergedSlugs = MERGED_ATHLETES.map((m) => m.slug);
    expect(new Set(mergedSlugs).size).toBe(MERGED_ATHLETES.length);
  });

  it("no row is a QID masquerading as a name", () => {
    expect(ROSTER.filter((r) => /^Q\d+$/.test(r.name))).toEqual([]);
    expect(ROSTER.filter((r) => /^q\d+$/.test(r.slug))).toEqual([]);
  });

  it("the QID row was resolved to Vipraj Nigam — verified 1/0/0 (v1.4.124 corrections)", () => {
    const vipraj = ROSTER.find((r) => r.wikidata_id === "Q133543335");
    expect(vipraj).toBeDefined();
    expect(vipraj!.name).toBe("Vipraj Nigam");
    expect(vipraj!.slug).toBe("vipraj-nigam");
    expect(vipraj!.sport).toBe("Cricket");
    expect(vipraj!.games).toEqual(["Asian Games"]);
    expect(vipraj!.years).toEqual({ "Asian Games": [2026] });
    // Verified in the v1.4.124 corrections: in India's AG 2026 men's cricket
    // squad (replacement for injured Varun Chakravarthy); India won the gold,
    // beating Pakistan by 19 runs in the final at Nisshin, 3 Oct 2026.
    expect(vipraj!.medals_source).toBe("Aichi-Nagoya 2026 men's cricket gold");
    expect(vipraj!.verification_status).toBe("verified");
    expect(verifiedMedalCount(vipraj!)).toEqual({ g: 1, s: 0, b: 0 });
  });
});

describe("v1.4.124 batch 1 — scope boundary (Aman, 26 Nov 2026)", () => {
  // Hard boundary, restated by Aman: profile pages ONLY for athletes who
  // represented India at the Olympics, Paralympics, Asian Games, Asian
  // Para Games or Commonwealth Games, plus senior national-team players
  // and chess grandmasters. No juniors, no domestic-only players, no
  // coaches, no other names. The roster is built from roster-extended
  // ONLY — nobody is added from any other source.
  const IN_SCOPE_GAMES = new Set([
    "Olympics",
    "Paralympics",
    "Asian Games",
    "Asian Para Games",
    "Commonwealth Games",
  ]);

  it("roster stays at exactly 3,619 rows (3,618 minus the Maharaja and the two bridge stubs, plus the 4 v1.4.164 additions)", () => {
    expect(ROSTER.length).toBe(3619);
    expect(ROSTER_COUNTS.total_rows).toBe(3619);
  });

  it("every row is in scope: a Games rep, a senior-team player, or a chess GM", () => {
    const outOfScope = ROSTER.filter(
      (r) =>
        !r.games.some((g) => IN_SCOPE_GAMES.has(g)) &&
        r.senior_teams === "" &&
        !r.chess_gm,
    );
    expect(outOfScope).toEqual([]);
  });

  it("no row lists a Games outside the five in-scope Games", () => {
    for (const r of ROSTER) {
      for (const g of r.games) {
        expect(IN_SCOPE_GAMES.has(g)).toBe(true);
      }
    }
  });

  it("the no-Games rows split exactly as audited: senior-only + GM-only", () => {
    const noGames = ROSTER.filter((r) => r.games.length === 0);
    // 1,120 at audit; the Maharaja (no Games, senior-team row) was removed
    // in the v1.4.124 corrections, so 1,119 remain — all senior-only or GM-only.
    // v1.4.164: three kabaddi rows (Bhavna Thakur, Ritu Sheoran, Sanju Devi)
    // gained Asian Games 2026, so 1,116 remain.
    expect(noGames.length).toBe(1116);
    const seniorOnly = noGames.filter((r) => r.senior_teams !== "");
    const gmOnly = noGames.filter((r) => r.chess_gm);
    expect(seniorOnly.length).toBe(1028);
    expect(gmOnly.length).toBe(88);
    // The split is exact: every no-Games row is one or the other, none is both.
    expect(seniorOnly.filter((r) => r.chess_gm)).toEqual([]);
    expect(gmOnly.filter((r) => r.senior_teams !== "")).toEqual([]);
    expect(new Set([...seniorOnly, ...gmOnly]).size).toBe(1116);
  });
});

describe("v1.4.124 batch 1 — slug disambiguation", () => {
  it("all 81 duplicate slugs were resolved (186 slug changes incl. the QID rename)", () => {
    // Spot-check the headline cases from the disambiguation file.
    expect(findMergedAthlete("gurmail-singh-1959")?.roster?.wikidata_id).toBe("Q5620154");
    expect(findMergedAthlete("gurmail-singh-1992")?.roster?.wikidata_id).toBe("Q43380298");
    expect(findMergedAthlete("harbhajan-singh-cricket")?.roster?.wikidata_id).toBe("Q9475");
    expect(findMergedAthlete("harbhajan-singh-basketball")?.roster?.wikidata_id).toBe("Q11708624");
    expect(findMergedAthlete("robin-singh-1963")?.roster?.wikidata_id).toBe("Q3520910");
    expect(findMergedAthlete("robin-singh-1970")?.roster?.wikidata_id).toBe("Q3527347");
    expect(findMergedAthlete("anil-kumar-1971")?.roster?.wikidata_id).toBe("Q21531064");
    expect(findMergedAthlete("anil-kumar-1979")?.roster?.wikidata_id).toBe("Q4764655");
    expect(findMergedAthlete("kavita-1987")?.roster?.wikidata_id).toBe("Q48618467");
    expect(findMergedAthlete("kavita-1993")?.roster?.wikidata_id).toBe("Q48618472");
    expect(findMergedAthlete("r-p-singh-1985")?.roster?.wikidata_id).toBe("Q3595504");
    expect(findMergedAthlete("r-p-singh-1965")?.roster?.wikidata_id).toBe("Q7273905");
    // The bare slugs must no longer exist as roster slugs.
    expect(ROSTER.some((r) => r.slug === "gurmail-singh")).toBe(false);
    expect(ROSTER.some((r) => r.slug === "harbhajan-singh")).toBe(false);
    // The Maharaja row (rajinder-singh-patiala, Q487443) was REMOVED in the
    // v1.4.124 corrections — out of scope, died 1900, never represented India.
    expect(findMergedAthlete("rajinder-singh-patiala")).toBeUndefined();
    expect(ROSTER.some((r) => r.wikidata_id === "Q487443")).toBe(false);
    // Rajinder Singh 1958 (1980 Olympic hockey gold) is a different person
    // and stays.
    expect(findMergedAthlete("rajinder-singh-1958")?.roster?.wikidata_id).toBe("Q7286164");
    // The bridge pair now hold their clean slugs (the dedup removed the
    // stub rows that had blocked the rename — see the corrections block).
    expect(findMergedAthlete("pranab-bardhan")?.roster?.wikidata_id).toBe("Q56434942");
    expect(findMergedAthlete("shibhnath-sarkar")?.roster?.wikidata_id).toBe("Q56434946");
    expect(findMergedAthlete("pranab-bardhan-q56434942")).toBeUndefined();
    expect(findMergedAthlete("shibhnath-sarkar-q56434946")).toBeUndefined();
  });

  it("Ankush Panghal merged onto the site boxer's slug (v1.4.124 corrections)", () => {
    // The roster's Ankush Panghal IS the site's boxer at /athletes/ankush
    // (AG 2026 80kg gold). Canonical slug 'ankush'; the old roster slug
    // 'ankush-panghal' no longer exists (it redirects to 'ankush' at the
    // route level — batch 2). The kabaddi senior stays separate.
    const merged = findMergedAthlete("ankush")!;
    expect(merged.roster?.wikidata_id).toBe("Q140916868");
    expect(merged.roster?.on_site).toBe(true);
    expect(merged.roster?.site_slug).toBe("ankush");
    // The site Person wins wholesale, so the merged display name stays the
    // site's "Ankush"; the roster carries the verified full name.
    expect(merged.name).toBe("Ankush");
    expect(merged.roster?.name).toBe("Ankush Panghal");
    // The site's own AG data already agrees: career gold, Men's 80kg, 2026.
    // v1.4.164: the inventory-verified Glasgow 2026 gold (Men's 80 kg) was
    // added as a second career item, so the career now holds both 2026 golds.
    expect(merged.career).toEqual([
      { games: "Asian Games", year: 2026, medal: "G", event: "Men's 80kg" },
      { games: "Commonwealth Games", year: 2026, medal: "G", event: "Men's 80 kg" },
    ]);
    expect(findMergedAthlete("ankush-panghal")).toBeUndefined();
    const rosterAnkush = findMergedAthlete("ankush-kabaddi")!;
    expect(rosterAnkush.roster?.wikidata_id).toBe("Q124759072");
    expect(rosterAnkush.roster?.senior_sports).toBe("Kabaddi");
  });

  it("on-site slugs never changed", () => {
    // The two on-site athletes in duplicate groups keep their site slug.
    expect(findMergedAthlete("manpreet-kaur")?.roster?.on_site).toBe(true);
    expect(findMergedAthlete("manpreet-kaur")?.roster?.wikidata_id).toBe("Q6751496");
    expect(findMergedAthlete("manpreet-kaur-football")?.roster?.wikidata_id).toBe("Q96742242");
    expect(findMergedAthlete("vijay-kumar")?.roster?.on_site).toBe(true);
    expect(findMergedAthlete("vijay-kumar")?.roster?.wikidata_id).toBe("Q654460");
    expect(findMergedAthlete("vijay-kumar-para-athletics")?.roster?.wikidata_id).toBe("Q121436768");
    // 127 of the 260 on-site rows resolve to a real site record (the 117
    // pre-existing ones, plus the 7 newly linked in v1.4.164 — Suruchi,
    // Kiran, T. G. Mani Ratnam, Sujeet, Rudrankksh, Narinder, Sunil
    // Kumar (wrestling) — plus the 3 new roster rows with Person
    // records: Tilottama Sen, Yashvir Singh, Abinaya Rajarajan).
    // v1.4.164 fix-up: the kumar-nitesh row no longer claims site_slug
    // 'nitesh', so it no longer resolves to the wrestler's Person
    // record — 128 before the fix-up, 127 after. The
    // other 133 matched the site's photo-map rows or nothing at all
    // and have no PEOPLE profile page yet — including the two
    // pre-existing exceptions below.
    const withProfile = ON_SITE_ROSTER.filter((r) => findPerson(r.site_slug));
    expect(withProfile.length).toBe(127);
    for (const slug of ["sheetal-devi", "sumit-antil"]) {
      expect(findPerson(slug)).toBeUndefined();
      expect(findMergedAthlete(slug)?.roster?.on_site).toBe(true);
    }
  });
});

describe("v1.4.124 batch 1 — verified-medals rule", () => {
  it("no row presents a verified 0 medals", () => {
    const unverifiedZero = ROSTER.filter(
      (r) => r.medals_g === 0 && r.medals_s === 0 && r.medals_b === 0 && r.medals_source === "",
    );
    expect(unverifiedZero.length).toBeGreaterThan(3000);
    for (const r of unverifiedZero) {
      expect(verifiedMedalCount(r)).toBeNull();
    }
    // The 254 verified rows all carry a real count and a source (99 at
    // v1.4.124 plus the 155 rows that first gained a verified count in
    // the v1.4.164 backfill).
    const verified = ROSTER.filter((r) => r.medals_source !== "");
    expect(verified.length).toBe(254);
    for (const r of verified) {
      const c = verifiedMedalCount(r);
      expect(c).not.toBeNull();
      expect(c!.g + c!.s + c!.b).toBeGreaterThan(0);
    }
  });

  it("known medallists with unverified counts are flagged, not zeroed", () => {
    const flagged = ROSTER.filter(isKnownMedallistWithUnverifiedCounts);
    expect(flagged.length).toBeGreaterThan(1000);
    for (const r of flagged) {
      expect(verifiedMedalCount(r)).toBeNull();
    }
  });
});

describe("v1.4.124 — data corrections (main-agent calls, 26 Nov 2026)", () => {
  it("the Maharaja row is absent; Rajinder Singh 1958 stays", () => {
    expect(ROSTER.some((r) => r.wikidata_id === "Q487443")).toBe(false);
    expect(ROSTER.some((r) => r.slug === "rajinder-singh-patiala")).toBe(false);
    const raj58 = ROSTER.find((r) => r.wikidata_id === "Q7286164")!;
    expect(raj58.slug).toBe("rajinder-singh-1958");
    expect(raj58.games).toEqual(["Olympics"]);
    expect(raj58.years).toEqual({ Olympics: [1980] });
  });

  it("Bardhan and Sarkar are verified 1/0/0 with the Jakarta pairs gold", () => {
    for (const qid of ["Q56434942", "Q56434946"]) {
      const r = ROSTER.find((x) => x.wikidata_id === qid)!;
      expect(r.verification_status).toBe("verified");
      expect(r.medals_source).toBe("Jakarta 2018 men's pairs gold");
      expect(verifiedMedalCount(r)).toEqual({ g: 1, s: 0, b: 0 });
      expect(r.years).toEqual({ "Asian Games": [2018] });
    }
    // No team bronze counted for either — not yet sourced.
    expect(ROSTER.find((x) => x.wikidata_id === "Q56434942")!.medals_b).toBe(0);
    expect(ROSTER.find((x) => x.wikidata_id === "Q56434946")!.medals_b).toBe(0);
  });

  it("the bridge stub rows were removed as duplicate Wikidata items (dedup)", () => {
    // Q109252785 / Q109282525 were near-empty stubs (only "human, male" +
    // the Wikipedia sitelink) for the same two men as the rich Q56434xxx
    // items (full bridge data + the 2018 gold). Two profile pages for one
    // man would be worse than merging, so the stubs are gone and the
    // verified pair hold the clean slugs.
    expect(ROSTER.some((r) => r.wikidata_id === "Q109252785")).toBe(false);
    expect(ROSTER.some((r) => r.wikidata_id === "Q109282525")).toBe(false);
    expect(findMergedAthlete("pranab-bardhan-bridge")).toBeUndefined();
    expect(findMergedAthlete("pranab-bardhan")?.roster?.wikidata_id).toBe("Q56434942");
    expect(findMergedAthlete("shibhnath-sarkar")?.roster?.wikidata_id).toBe("Q56434946");
  });

  it("Ankush Panghal counts both 2026 golds — Aichi + Glasgow (v1.4.164 reverses the v1.4.124 hold)", () => {
    // v1.4.124 held the Glasgow gold uncounted: Asianet confirmed the CWG
    // 2026 title, but the site's own Glasgow data had no per-athlete
    // boxing record. v1.4.164 reverses that hold — the 2026 medallist
    // inventory verifies the Glasgow men's 80kg gold, so it is now counted
    // and the stale "NOT counted" note was corrected in the roster row.
    const ankush = ROSTER.find((x) => x.wikidata_id === "Q140916868")!;
    expect(verifiedMedalCount(ankush)).toEqual({ g: 2, s: 0, b: 0 });
    expect(ankush.medals_source).toBe("Aichi-Nagoya 2026 men's 80kg boxing gold; Aichi-Nagoya 2026 + Glasgow 2026 medallist inventory (games-medallist-inventory-2026.json; Wikipedia medallist tables retrieved 1 Dec 2026)");
    expect(ankush.years).toEqual({ "Asian Games": [2026], "Commonwealth Games": [2026] });
    expect(ankush.verification_notes).toContain("medals now 2/0/0");
    expect(ankush.verification_notes).not.toContain("NOT counted");
  });
});

describe("v1.4.124 batch 1 — merge with existing PEOPLE", () => {
  it("merged list is 3,619 roster rows + the 11 unmatched site rows", () => {
    expect(PEOPLE.length).toBe(138);
    expect(MERGED_ATHLETES.length).toBe(3630);
    expect(MERGED_ATHLETES.filter((m) => m.roster === null).length).toBe(11);
    expect(mergedOnSiteAthletes().length).toBe(260);
    // The /athletes page displays the merged length: 3,630 "athletes and
    // teams" = 3,623 people + 7 team entries (all 7 teams are site-only).
    expect(MERGED_ATHLETES.filter((m) => m.isTeam).length).toBe(7);
    expect(MERGED_ATHLETES.filter((m) => !m.isTeam).length).toBe(3623);
  });

  it("the 260 on-site athletes keep their site record, with roster games unioned in", () => {
    // Every field except `games` is identical: the site record wins
    // wholesale for slug, name, sport, photos, PBs, honours, career and
    // medal counts. `games` is the one exception (v1.4.124 batch 3): the
    // merged games are the UNION of the site record's games and the
    // roster row's verified games, because the site record can lack a
    // verified Games label the roster confirms (Parveen gains Asian
    // Para Games).
    const fields = ["slug", "name", "sport", "gender", "tagline", "career", "honours", "isTeam", "featured", "img"] as const;
    // 127 have a site record to diff against; the other 133 (including
    // sheetal-devi and sumit-antil) have no PEOPLE profile yet, so
    // there is nothing to diff.
    const withProfile = ON_SITE_ROSTER.filter((r) => findPerson(r.site_slug));
    expect(withProfile.length).toBe(127);
    for (const r of withProfile) {
      const before = findPerson(r.site_slug)!;
      const after = findMergedAthlete(before.slug)!;
      expect(after.roster).toBe(r);
      for (const f of fields) {
        expect(JSON.stringify(after[f])).toBe(JSON.stringify(before[f]));
      }
      const expectedGames = [...before.games, ...r.games.filter((g) => !before.games.includes(g))];
      expect(after.games).toEqual(expectedGames);
      // The merged record is reachable under the site slug, and the
      // roster row still points at it.
      expect(sitePersonFor(r)).toBe(before);
    }
  });

  it("roster-only athletes get a bare skeleton — no invented bio, PB or honours", () => {
    const vipraj = findMergedAthlete("vipraj-nigam")!;
    expect(vipraj.career).toEqual([]);
    expect(vipraj.honours).toEqual([]);
    expect(vipraj.featured).toBe(false);
    expect(vipraj.isTeam).toBe(false);
    expect(vipraj.games).toEqual(["Asian Games"]);
    expect(vipraj.sport).toBe("Cricket");
  });
});

describe("v1.4.124 batch 1 — helpers", () => {
  it("primarySport follows the resolved batch-2 rule (site sport wins, else first-listed, never guessed)", () => {
    // The 9 verified multi-sport rows are the 8 on-site wrestlers
    // ("Freestyle Wrestling; Wrestling") whose site sport is Wrestling,
    // plus Soman Rana ("Athletics; Para Athletics"), who has no PEOPLE
    // profile — her Glasgow 2026 gold (v1.4.164 backfill) made her the
    // ninth verified multi-sport row. Antim Panghal joined the
    // wrestlers the same way (Aichi 2026 silver).
    const verifiedMulti = ROSTER.filter((r) => r.sport.includes(";") && r.medals_source !== "");
    expect(verifiedMulti.length).toBe(9);
    for (const r of verifiedMulti) {
      const site = findPerson(r.site_slug);
      if (!site) {
        // Soman Rana: no site record, so the first-listed sport is the
        // fallback, exactly as for roster-only rows below.
        expect(r.slug).toBe("soman-rana");
        expect(primarySport(r)).toBe("Athletics");
        continue;
      }
      expect(site.sport).toBe("Wrestling");
      expect(primarySport(r, site.sport)).toBe("Wrestling");
      // Without a site record the first-listed sport is the fallback.
      expect(primarySport(r)).toBe("Freestyle Wrestling");
    }
    // Roster-only multi-sport rows resolve to the first-listed sport.
    const rosterOnlyMulti = ROSTER.filter((r) => r.sport.includes(";") && !r.on_site);
    expect(rosterOnlyMulti.length).toBeGreaterThan(0);
    for (const r of rosterOnlyMulti) {
      expect(primarySport(r)).toBe(r.sport.split(";")[0].trim());
    }
    // Empty sport is never guessed.
    const none = ROSTER.filter((r) => r.sport === "");
    expect(none.length).toBe(90); // 125 before v1.4.164 filled 35 from the inventory
    for (const r of none) expect(primarySport(r)).toBe("");
  });

  it("capYears parses senior-team cap ranges and returns null when blank", () => {
    const capped = ROSTER.find((r) => /\(cap \d{4}–\d{4}\)/.test(r.senior_teams));
    expect(capped).toBeDefined();
    const cy = capYears(capped!);
    expect(cy).not.toBeNull();
    expect(cy!.start).toBeGreaterThanOrEqual(1900);
    expect(cy!.end).toBeGreaterThanOrEqual(cy!.start);
    const openEnded = ROSTER.find((r) => /\(cap \d{4}–\)/.test(r.senior_teams));
    if (openEnded) expect(capYears(openEnded!)!.end).toBeNull();
    const noCap = ROSTER.find((r) => r.senior_teams !== "" && !r.senior_teams.includes("(cap"));
    expect(noCap).toBeDefined();
    expect(capYears(noCap!)).toBeNull();
    const notSenior = ROSTER.find((r) => r.senior_teams === "")!;
    expect(capYears(notSenior)).toBeNull();
  });

  it("gamesYears returns [] for unknown years, never an invented year", () => {
    const noYears = ROSTER.find((r) => r.games.length > 0 && Object.keys(r.years).length === 0)!;
    expect(gamesYears(noYears, noYears.games[0])).toEqual([]);
    const withYears = ROSTER.find((r) => Object.keys(r.years).length > 0)!;
    const game = Object.keys(withYears.years)[0];
    expect(gamesYears(withYears, game)).toEqual(withYears.years[game]);
  });
});
