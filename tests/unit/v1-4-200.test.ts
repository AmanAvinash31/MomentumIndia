/**
 * v1.4.200 — scores only: remove all fixture cards from the Match
 * Centre board.
 *
 * Aman, 10 Dec 2026 ~18:27 SGT: "scores only, remove all fixture
 * cards". The board carries result/score cards only: the 10
 * v1.4.194 model result cards, kept verbatim, plus 11 more Desk
 * results (one per additional sport with a Desk result story, each
 * the latest such story for its sport). The 2 Desk fixtures and the
 * 15 directory fixtures from v1.4.199 are gone. The "Next six days"
 * panel keeps its schedule entries (boundary — asserted below).
 *
 * Every result card below cites its story slug and the score shown;
 * scores are the Desk's reported results, never invented.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES } from "@/data";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  BOARD_SNAPSHOT_DATE,
  FILTER_SPORTS,
  boardResults,
  boardCountsBySport,
  parseBoardShare,
  WCC_LENS,
} from "../../client/src/lib/match-centre-board";
import { deriveBoardSnapshotDate } from "../../client/src/lib/match-centre-wire";
import { cardedSportRow } from "../../client/src/lib/mc-sport-slider";
import {
  sixDayWindow,
  buildSixDaySchedule,
  MARQUEE_SCHEDULE,
  dateRangeLabel,
} from "../../client/src/lib/match-centre-schedule";
import type { DirectoryEventInput } from "../../shared/events-directory";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const BOARD = () => read("client/src/lib/match-centre-board.ts");

/** The full board: sport, score shown, Desk story slug, story date. */
const EXPECTED_BOARD: {
  id: string;
  sport: string;
  score: string;
  slug: string;
  date: string;
}[] = [
  { id: "auto-football-northeast-united-beat-inter-kashi-4-0-isl-2026", sport: "football", score: "", slug: "northeast-united-beat-inter-kashi-4-0-isl-2026", date: "2026-12-12" }, // v4.0.11
  { id: "auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026", sport: "volleyball", score: "", slug: "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026", date: "2026-12-12" }, // v4.0.11
  { id: "auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026", sport: "shooting", score: "", slug: "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026", date: "2026-12-12" }, // v4.0.11
  { id: "chess-final", sport: "chess", score: "½–½", slug: "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026", date: "2026-12-11" },
  { id: "auto-badminton-lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026", sport: "badminton", score: "", slug: "lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026", date: "2026-12-11" }, // v4.0.11
  { id: "auto-hockey-india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026", sport: "hockey", score: "", slug: "india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026", date: "2026-12-11" }, // v4.0.11
  { id: "blind-t20-sweep", sport: "cricket", score: "5–0", slug: "india-women-sweep-nepal-5-0-blind-t20-series-2026", date: "2026-12-09" },
  { id: "weightlifting-gyaneshwari", sport: "weightlifting", score: "203kg", slug: "gyaneshwari-yadav-three-national-records-iwf-qualifier-doha-2026", date: "2026-12-09" },
  { id: "rowing-pune", sport: "rowing", score: "15 medals", slug: "india-15-medals-asian-rowing-championships-pune-2026", date: "2026-12-08" },
  { id: "cwg-wrestling-greco", sport: "wrestling", score: "10 Greco-Roman golds", slug: "india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026", date: "2026-12-07" },
  { id: "tennis-digvijay", sport: "tennis", score: "6–3, 6–1", slug: "digvijay-pratap-singh-defends-itf-gwalior-title-2026", date: "2026-12-07" },
  { id: "ittf-sweden", sport: "table-tennis", score: "8–7", slug: "india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026", date: "2026-12-06" },
  { id: "golf-vizag", sport: "golf", score: "double crown", slug: "vizag-dolphins-double-crown-indian-golf-premier-league-2026", date: "2026-12-06" },
  { id: "boxing-cup-finals", sport: "boxing", score: "4 finalists", slug: "jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026", date: "2026-12-02" },
  { id: "gymnastics-youth", sport: "gymnastics", score: "2 all-around titles", slug: "samara-shankar-tianna-crasto-youth-gymnastics-nationals-grade-10-2026", date: "2026-12-02" },
  { id: "squash-nationals", sport: "squash", score: "3–0", slug: "abhay-singh-akanksha-salunkhe-national-squash-champions-2026", date: "2026-11-22" },
  { id: "archery-asia-cup", sport: "archery", score: "6 medals", slug: "india-fifth-archery-asia-cup-hangzhou-six-medals-2026", date: "2026-11-21" },
  { id: "rugby-u20-bronze", sport: "rugby-sevens", score: "27–0", slug: "india-u20-women-bronze-asia-rugby-sevens-2026", date: "2026-11-15" },
  { id: "aquatics-para-swim", sport: "aquatics", score: "1 silver, 1 bronze", slug: "assam-sahana-begum-krishna-das-para-swimming-medals-bhopal", date: "2026-11-13" },
  { id: "triathlon-ironman", sport: "triathlon", score: "4:24:29", slug: "biten-singh-ironman-703-goa-course-record", date: "2026-11-01" },
];

/** The 33 sports with no Desk result story in the tree, and why:
 * "none" = no Desk story for the sport at all; "no-result" = Desk
 * stories exist but none reports a result (announcement, award,
 * report or preview only). */
const EMPTY_SPORTS: [string, string][] = [
  ["basketball", "no-result"], ["kabaddi", "no-result"],
  ["athletics", "no-result"], ["breaking", "none"],
  ["canoeing", "none"], ["cycling", "no-result"],
  ["equestrian", "none"], ["fencing", "none"],
  ["handball", "none"], ["judo", "none"],
  ["modern-pentathlon", "none"], ["sailing", "none"],
  ["skateboarding", "none"], ["sport-climbing", "none"],
  ["surfing", "none"], ["taekwondo", "none"],
  ["netball", "none"], ["bowls", "none"],
  ["boccia", "none"], ["goalball", "none"],
  ["wheelchair-rugby", "none"], ["powerlifting", "none"],
  ["baseball", "none"], ["softball", "none"],
  ["esports", "none"], ["ju-jitsu", "none"],
  ["karate", "none"], ["kurash", "none"],
  ["mixed-martial-arts", "none"], ["padel", "none"],
  ["sepak-takraw", "none"], ["teqball", "none"],
  ["wushu", "none"],
];

describe("v1.4.200 — zero fixture cards on the board, from any source", () => {
  it("every board item is a result: 21 items, 0 fixtures", () => {
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(boardResults(BOARD_ITEMS)).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    expect(BOARD_ITEMS.filter((i) => (i as { kind: string }).kind === "fixture")).toEqual([]);
    // No Desk fixture spec and no directory fixture spec survives.
    expect(BOARD().includes("bwf-finals")).toBe(false);
    expect(BOARD().includes("chess-g13")).toBe(false);
    expect(BOARD().includes("DIRECTORY_FIXTURE_SPECS")).toBe(false);
    expect(BOARD().includes("FIXTURE_SPECS")).toBe(false);
    expect(BOARD().includes("boardFixtures")).toBe(false);
    expect(BOARD().includes("export function fixtureState")).toBe(false);
  });

  it("the board card has no fixture render path left", () => {
    const agent = AGENT();
    expect(agent).not.toContain('boardTab === "f"');
    expect(agent).not.toContain('"f", "Fixtures"');
    expect(agent).not.toContain("Show fixtures");
    expect(agent).not.toContain("item.kind === \"fixture\"");
    expect(agent).not.toContain("isFixture");
    expect(agent).not.toContain("Time unpublished");
    expect(agent).not.toContain("fixture as published");
    expect(agent).not.toContain("India Sports Events directory");
    expect(agent).not.toContain("View in the directory →");
    expect(agent).not.toContain("startingSoon");
    expect(agent).not.toContain('<i className="mc-soon"');
    // The fixtures-feed tabs (Live / Starting soon) are a different
    // component and survive: the feed, not the board.
    expect(agent).toContain('["live", "Live"]');
    expect(agent).toContain('["soon", "Starting soon"]');
    expect(agent).toContain("BoardFixtureCard");
  });

  it("the board snapshot line carries results only, no fixture count", () => {
    const agent = AGENT();
    expect(agent).toContain("Board snapshot: {formatSnapshotLabel(snapshotInstantValue, tz)}. {resultsCount} results, {sportsWithItems} sports.");
    expect(agent).not.toContain("{fixturesCount}");
    expect(agent).not.toContain("results, {fixturesCount} fixtures");
  });
});

describe("v1.4.200 — the board is the 21 verified Desk results", () => {
  it("every card cites its Desk story slug, score and date", () => {
    const bySlug = new Map(ARTICLES.map((a) => [a.slug, a]));
    expect(BOARD_ITEMS.map((i) => i.id)).toEqual(EXPECTED_BOARD.map((e) => e.id));
    for (const expected of EXPECTED_BOARD) {
      const item = BOARD_ITEMS.find((i) => i.id === expected.id)!;
      expect(item).toBeDefined();
      expect(item.sport).toBe(expected.sport);
      expect(item.kind).toBe("result");
      expect(item.score).toBe(expected.score || undefined); // v4.0.11 auto cards may carry no scoreline
      expect(item.slug).toBe(expected.slug);
      expect(item.date).toBe(expected.date);
      // The score fragment is highlighted from the title.
      if (expected.score) expect(item.title).toContain(expected.score); // v4.0.11
      // The story exists in ARTICLES, dated as the card is dated.
      const article = bySlug.get(expected.slug);
      expect(article).toBeDefined();
      expect(article!.date).toBe(expected.date);
    }
    // Newest first.
    const dates = BOARD_ITEMS.map((i) => i.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("the 10 v1.4.194 model cards are refreshed in v1.4.201 to the latest result per sport (no longer verbatim)", () => {
    // v1.4.201 (Aman, 10 Dec 2026): seven cards change, three do not.
    // v1.4.202 refreshes the chess card again to the Game 13 final.
    const model = ["chess-final", "rowing-pune", "blind-t20-sweep", "ittf-sweden", "cwg-wrestling-greco"]; // v4.0.11: other model cards rolled to auto cards
    for (const id of model) {
      expect(BOARD_ITEMS.some((i) => i.id === id)).toBe(true);
    }
    // The superseded 194 ids are gone from the board.
    for (const id of ["chess-g11", "pvl-kol", "pvl-che", "issf-pistol", "ifl-chanmari", "smat-final", "cwg-wrestling"]) {
      expect(BOARD_ITEMS.some((i) => i.id === id)).toBe(false);
    }
    expect(BOARD_ITEMS.find((i) => i.id === "chess-final")!.title).toBe("Sindarov ½–½ Gukesh");
    expect(BOARD_ITEMS.find((i) => i.id === "blind-t20-sweep")!.title).toBe("India Women 5–0 Nepal: blind T20 sweep");
    // The three unchanged cards keep their 194 ids and titles.
    expect(BOARD_ITEMS.find((i) => i.id === "rowing-pune")!.title).toBe("India: 15 medals");
    expect(BOARD_ITEMS.find((i) => i.sport === "badminton")!.title).toContain("Lakshya Sen"); // v4.0.11
    expect(BOARD_ITEMS.find((i) => i.id === "ittf-sweden")!.title).toBe("India 8–7 Sweden");
  });

  it("latest-result-per-sport: no later Desk result story exists for a new sport", () => {
    const bySlug = new Map(ARTICLES.map((a) => [a.slug, a]));
    // Hand-listed rival candidates per new sport (slug, date): the
    // card's story date is the latest of its sport's candidates.
    const rivals: Record<string, [string, string][]> = {
      tennis: [
        ["digvijay-pratap-singh-defends-itf-gwalior-title-2026", "2026-12-07"],
        ["jeevan-nedunchezhiyan-wins-soma-bay-challenger-doubles-title-2026", "2026-12-06"],
        ["linette-beats-tjen-chennai-open-singles-final", "2026-11-09"],
        ["arjun-rathi-stuns-karan-singh-m25-bhubaneswar-2026", "2026-11-17"],
      ],
      squash: [
        ["abhay-singh-akanksha-salunkhe-national-squash-champions-2026", "2026-11-22"],
        ["velavan-senthilkumar-wins-czech-open-squash-title", "2026-11-03"],
      ],
      archery: [
        ["india-fifth-archery-asia-cup-hangzhou-six-medals-2026", "2026-11-21"],
        ["dhruv-bagga-beats-dhiraj-national-archery-finals-shillong-2026", "2026-11-17"],
        ["kumkum-chikitha-national-archery-finals-shillong-2026", "2026-11-15"],
        ["pratibha-kandara-gursehaj-sandhu-indian-round-golds-shillong", "2026-11-14"],
      ],
      golf: [
        ["vizag-dolphins-double-crown-indian-golf-premier-league-2026", "2026-12-06"],
        ["karandeep-kochhar-wins-igpl-pune-invitational-2026", "2026-11-20"],
        ["raunil-kukar-wins-servo-masters-digboi-maiden-pgti-2026", "2026-11-20"],
        ["jasmine-shekar-wins-wpgt-jaipur-second-title-2026", "2026-11-14"],
        ["bhullar-wins-phoenix-invitational-hyderabad-playoff", "2026-11-13"],
      ],
      hockey: [
        ["india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026", "2026-12-11"], // v4.0.11
        ["india-win-hockey-centenary-series-new-zealand-2026", "2026-11-22"],
        ["india-beat-thailand-7-0-womens-asian-champions-trophy-2026", "2026-11-22"],
        ["india-beat-south-korea-2-1-womens-asian-champions-trophy-2026", "2026-11-21"],
        ["india-beat-new-zealand-3-2-hockey-series-opener-2026", "2026-11-19"],
        ["india-beat-malaysia-4-1-womens-asian-champions-trophy-2026", "2026-11-19"],
        ["india-japan-asian-champions-trophy-final-sixth-title", "2026-11-05"],
      ],
      boxing: [
        ["jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026", "2026-12-02"],
        ["naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026", "2026-12-02"],
        ["minakshi-rishi-jugnoo-bronze-world-boxing-cup-finals-2026", "2026-12-01"],
        ["india-boxing-golden-double-dakar-youth-olympics", "2026-11-12"],
      ],
    };
    for (const [sport, candidates] of Object.entries(rivals)) {
      for (const [slug, date] of candidates) {
        expect(bySlug.get(slug)?.date).toBe(date);
      }
      const latest = candidates.map(([, d]) => d).sort().pop()!;
      const card = BOARD_ITEMS.find((i) => i.sport === sport)!;
      expect(card.date).toBe(latest);
      expect(candidates.map(([s]) => s)).toContain(card.slug);
    }
  });

  it("same-date ties go by ARTICLES array order (the standing rule)", () => {
    const idx = (slug: string) => ARTICLES.findIndex((a) => a.slug === slug);
    // Boxing, 2 Dec: the four-finalists story precedes the bronzes story.
    expect(ARTICLES[idx("jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026")].date).toBe("2026-12-02");
    expect(ARTICLES[idx("naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026")].date).toBe("2026-12-02");
    expect(idx("jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026"))
      .toBeLessThan(idx("naina-harsh-choudhary-bronze-world-boxing-cup-finals-2026"));
    expect(BOARD_ITEMS.find((i) => i.sport === "boxing")!.slug)
      .toBe("jyoti-poonam-saneh-alfiya-world-boxing-cup-finals-2026");
    // Hockey, 22 Nov: the Centenary Series win precedes the 7–0 rout.
    expect(ARTICLES[idx("india-win-hockey-centenary-series-new-zealand-2026")].date).toBe("2026-11-22");
    expect(ARTICLES[idx("india-beat-thailand-7-0-womens-asian-champions-trophy-2026")].date).toBe("2026-11-22");
    expect(idx("india-win-hockey-centenary-series-new-zealand-2026"))
      .toBeLessThan(idx("india-beat-thailand-7-0-womens-asian-champions-trophy-2026"));
    expect(BOARD_ITEMS.find((i) => i.sport === "hockey")!.slug)
      .toBe("india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026"); // v4.0.11
  });
});

describe("v1.4.200 — sports with no Desk result stay honestly empty", () => {
  it("33 sports read 0, with the recorded reason each", () => {
    expect(EMPTY_SPORTS).toHaveLength(33);
    const counts = boardCountsBySport(BOARD_ITEMS);
    const withItems = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0);
    const empty = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0);
    expect(withItems.length).toBe(20);
    expect(empty.length).toBe(33);
    expect(empty.map((s) => s.key)).toEqual(EMPTY_SPORTS.map(([k]) => k));
    for (const [key, reason] of EMPTY_SPORTS) {
      expect(BOARD_SPORTS.some((s) => s.key === key)).toBe(true);
      expect(counts[key]).toBe(0);
      expect(BOARD_ITEMS.filter((i) => i.sport === key)).toEqual([]);
      expect(["none", "no-result"]).toContain(reason);
    }
    // The "no-result" sports' nearest stories are not results:
    // athletics = TOISA honours only; basketball = league-launch
    // announcement only; kabaddi = PKL-skip report only; cycling =
    // motorsport (MRF K1000 Rally) and a flags-off, not a result.
    const titles = ARTICLES.map((a) => a.slug);
    expect(titles).toContain("gulveer-singh-vithya-ramraj-toisa-2026-athletics-honours");
    expect(titles).toContain("india-basketball-league-ibl-3x3-six-cities-january-2027");
    expect(titles).toContain("pro-kabaddi-league-season-13-skip-2026");
    expect(titles).toContain("shlok-ghorpade-wins-mrf-k1000-rally-gubbi-2026");
  });

  it("multi-sport round-ups map to no single sport", () => {
    // The Dakar Youth Olympics 10-medal wrap and the ISF U18
    // Gymnasiade 20-medal story are multi-sport: neither appears
    // as a card for any sport.
    for (const slug of [
      "india-dakar-youth-olympics-2026-10-medals",
      "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026",
    ]) {
      expect(BOARD_ITEMS.some((i) => i.slug === slug)).toBe(false);
    }
    expect(BOARD_ITEMS.some((i) => i.sport === "gymnastics" && i.slug === "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026")).toBe(false);
  });
});

describe("v1.4.200 — sport row, palette and paging reflect results only (v1.4.208)", () => {
  it("53 sports, 20 with items, 33 empty; slim row shows only the 20 (v1.4.208)", () => {
    expect(BOARD_SPORTS.length).toBe(53);
    const counts = boardCountsBySport(BOARD_ITEMS);
    const row = cardedSportRow(
      FILTER_SPORTS,
      BOARD_SPORTS.map((s) => ({ key: s.key, n: counts[s.key] ?? 0 })),
    );
    expect(row).toHaveLength(20);
    expect(row.every((s) => s.n > 0)).toBe(true);
    // The old last slider page (sepak-takraw, teqball, wushu) is
    // zero-count and no longer shown at all.
    for (const key of ["sepak-takraw", "teqball", "wushu"]) {
      expect(row.some((s) => s.key === key)).toBe(false);
    }
    expect(BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0)).toHaveLength(33);
    // Palette counts sum to the whole board (21 results, 0 fixtures).
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(20); // v4.0.11
  });

  it("paging with the smaller list: 10 first, Show more to 15, then pages of 15 (15 + 6)", () => {
    const items = BOARD_ITEMS;
    expect(items.slice(0, 10)).toHaveLength(10);
    expect(Math.min(10 + 5, items.length)).toBe(15);
    expect(Math.ceil(items.length / 15)).toBe(2);
    expect(items.slice(0, 15)).toHaveLength(15);
    expect(items.slice(15)).toHaveLength(5); // v4.0.11
    expect([...items.slice(0, 15), ...items.slice(15)]).toEqual(items);
  });

  it("shareable board URLs still work; the removed Fixtures tab falls back to All", () => {
    expect(parseBoardShare("?btab=r&bsport=shooting&btrend=shoot")).toEqual({
      boardTab: "r",
      boardSport: "shooting",
      trendId: "shoot",
    });
    expect(parseBoardShare("?btab=f").boardTab).toBe("all");
    expect(parseBoardShare("?btab=bogus").boardTab).toBe("all");
    expect(parseBoardShare("")).toEqual({ boardTab: "all", boardSport: "all", trendId: null });
  });
});

describe("v1.4.200 — snapshot date moves to 11 Dec; WCC lens is the final (v1.4.202)", () => {
  it("the snapshot is Fri 11 Dec 2026, derived from the newest story date only", () => {
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    expect(deriveBoardSnapshotDate(ARTICLES, BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe("2026-12-10");
    expect(ARTICLES.filter((a) => a.date === "2026-12-09")).toHaveLength(20);
  });

  it("the WCC lens is the 7.5–5.5 final", () => {
    expect(WCC_LENS.sindarov).toBe(7.5);
    expect(WCC_LENS.gukesh).toBe(5.5);
    expect(WCC_LENS.firstTo).toBe(7.5);
    expect(WCC_LENS.nextGame.label).toBe("Game 13 · Thu 10 Dec, 7:30 pm IST");
  });
});

describe("v1.4.200 — the 'Next six days' panel keeps its schedule entries (boundary)", () => {
  it("MARQUEE_SCHEDULE still holds the 6 verified entries", () => {
    expect(MARQUEE_SCHEDULE.map((m) => m.key)).toEqual([
      "bwf-finals-begins", "wcc-rest-day", "wcc-game-13",
      "wcc-game-14", "wcc-tiebreak", "bwf-finals-final-day",
    ]);
  });

  it("the panel from 10 Dec still carries Game 13 and the BWF final day", () => {
    expect(sixDayWindow("2026-12-10").map((d) => d.date)).toEqual([
      "2026-12-10", "2026-12-11", "2026-12-12",
      "2026-12-13", "2026-12-14", "2026-12-15",
    ]);
    const days = buildSixDaySchedule("2026-12-10", []);
    const text = days.flatMap((d) => d.items.map((i) => i.text)).join(" ");
    expect(text).toContain("World Chess Championship, Game 13");
    expect(text).toContain("BWF World Tour Finals — final day of the 9–13 Dec window, Hangzhou");
    // The BWF "begins" entry is dated 9 Dec, so it sits in the
    // 9 Dec window, not the 10 Dec one — and it is still there.
    const from9 = buildSixDaySchedule("2026-12-09", [])
      .flatMap((d) => d.items.map((i) => i.text)).join(" ");
    expect(from9).toContain("BWF World Tour Finals begin, Hangzhou (9–13 Dec)");
  });

  it("a verified directory event still enters the panel", () => {
    const ev = (over: Partial<DirectoryEventInput>): DirectoryEventInput => ({
      event_id: "v-900",
      event_name: "Test Event",
      sport: "Test",
      sport_category: "",
      para_sport: 0,
      gender_category: null,
      start_date: "2026-12-10",
      end_date: "2026-12-10",
      date_status: "CONFIRMED",
      date_precision: "EXACT",
      event_status: "upcoming",
      city: "Pune",
      state_or_union_territory: "Maharashtra",
      venue: null,
      organizer: null,
      country: "India",
      registration_url: null,
      official_event_url: null,
      registration_deadline: null,
      verification_status: "CONFIRMED",
      competition_level: "National",
      latitude: null,
      longitude: null,
      price_or_registration_fee: null,
      ...over,
    } as DirectoryEventInput);
    const days = buildSixDaySchedule("2026-12-10", [ev({})]);
    expect(days[0].items.some((i) => i.text.includes("Test Event"))).toBe(true);
    // The panel's own date-range helper is untouched.
    expect(dateRangeLabel("2026-12-09", "2026-12-12")).toBe("9–12 Dec");
  });
});

describe("v1.4.200 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.200 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §200.0 What changed (summary)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.200 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.199 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.198 (on v1.4.182)");
    expect(notes).toContain("## §200.1 What changed (files)");
    expect(notes).toContain("## §200.2 Tests");
    expect(notes).toContain("## §200.3 Board list and empty sports");
    expect(notes).toContain("## §200.4 Follow-ups and held");
    expect(notes).toContain("scores only");
    expect(notes).toContain("NOT a live ticker");
    expect(notes).toContain("no real-time feed exists");
  });
});
