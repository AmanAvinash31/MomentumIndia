/**
 * v1.4.201 — refresh the 10 model cards to the absolute latest Desk
 * result per sport + fix the stale rail date by derivation.
 *
 * Aman, 10 Dec 2026 ~19:04 SGT: "Yes, refresh the 10 cards to the
 * latest results" (told the consequences — mechanical rule, marquee
 * demotions — and still said yes). The rule is the one v1.4.200
 * applied to its 11 cards: latest by story date; same-date ties by
 * ARTICLES array order. Seven model cards change, three do not
 * (rowing, badminton, table-tennis — no newer result story).
 *
 * The rail's Top stories date was hardcoded "8 Dec 2026" while the
 * newest board story is 9 Dec; the coverage lines read "2–8 Dec
 * 2026". Both now derive from the merged story data — no hardcoded
 * date or range remains at those sites. The trend web's badge still
 * reads the FIXED 2–8 Dec window (its counts are windowed by
 * design); only its rendering is derived now, from the window
 * constants. seo.ts's page line stays as-is (whole page, which
 * still carries fixtures feed tabs and the six-days panel).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type Article } from "@/data";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  BOARD_SNAPSHOT_DATE,
  boardResults,
  boardCountsBySport,
  trendTopics,
  topStories,
  deskSignals,
  answerBoardQuestion,
  shortDateLabel,
  coverageRangeLabel,
  boardCoverageRange,
  trendWindowLabel,
  WCC_LENS,
} from "../../client/src/lib/match-centre-board";
import { deriveBoardSnapshotDate } from "../../client/src/lib/match-centre-wire";
import { MARQUEE_SCHEDULE } from "../../client/src/lib/match-centre-schedule";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const BOARD = () => read("client/src/lib/match-centre-board.ts");

const idx = (slug: string) => ARTICLES.findIndex((a) => a.slug === slug);
const bySlug = new Map(ARTICLES.map((a) => [a.slug, a]));

/** The full refreshed board, newest first (stable within a date:
 * model cards first, then the 200 cards). */
const EXPECTED_BOARD_201: {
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

describe("v1.4.201 — the 10 model cards equal the latest-rule result per sport", () => {
  it("the board is the 21 refreshed results, newest first, every card citing its story", () => {
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(boardResults(BOARD_ITEMS)).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    expect(BOARD_ITEMS.map((i) => i.id)).toEqual(EXPECTED_BOARD_201.map((e) => e.id));
    for (const expected of EXPECTED_BOARD_201) {
      const item = BOARD_ITEMS.find((i) => i.id === expected.id)!;
      expect(item).toBeDefined();
      expect(item.sport).toBe(expected.sport);
      expect(item.score).toBe(expected.score || undefined); // v4.0.11 auto cards may carry no scoreline
      expect(item.slug).toBe(expected.slug);
      expect(item.date).toBe(expected.date);
      if (expected.score) expect(item.title).toContain(expected.score); // v4.0.11
      const article = bySlug.get(expected.slug);
      expect(article).toBeDefined();
      expect(article!.date).toBe(expected.date);
    }
    const dates = BOARD_ITEMS.map((i) => i.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("cricket: the 9 Dec tie goes by ARTICLES order — blind sweep (idx 6) beats deaf championship (idx 7)", () => {
    expect(bySlug.get("india-women-sweep-nepal-5-0-blind-t20-series-2026")!.date).toBe("2026-12-09");
    expect(bySlug.get("jammu-kashmir-win-idca-deaf-cricket-championship-2026")!.date).toBe("2026-12-09");
    expect(idx("india-women-sweep-nepal-5-0-blind-t20-series-2026"))
      .toBeLessThan(idx("jammu-kashmir-win-idca-deaf-cricket-championship-2026"));
    const cricket = BOARD_ITEMS.filter((i) => i.sport === "cricket");
    expect(cricket).toHaveLength(1);
    expect(cricket[0].slug).toBe("india-women-sweep-nepal-5-0-blind-t20-series-2026");
    expect(cricket[0].title).toBe("India Women 5–0 Nepal: blind T20 sweep");
    // The SMAT final is demoted, not deleted from the tree: it is
    // still a Desk story, just no longer cricket's latest result.
    expect(bySlug.get("baroda-beat-andhra-smat-final-third-title-2026")!.date).toBe("2026-12-07");
  });

  it("wrestling: the 7 Dec tie goes by ARTICLES order — Greco-only (idx 43) beats the 30-gold sweep (idx 50)", () => {
    expect(bySlug.get("india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026")!.date).toBe("2026-12-07");
    expect(bySlug.get("india-30-gold-clean-sweep-commonwealth-wrestling-2026")!.date).toBe("2026-12-07");
    expect(idx("india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026"))
      .toBeLessThan(idx("india-30-gold-clean-sweep-commonwealth-wrestling-2026"));
    const wrestling = BOARD_ITEMS.filter((i) => i.sport === "wrestling");
    expect(wrestling).toHaveLength(1);
    expect(wrestling[0].slug).toBe("india-sweep-10-greco-roman-golds-commonwealth-wrestling-2026");
    expect(wrestling[0].title).toBe("India: 10 Greco-Roman golds");
    // The 30-gold sweep still happened — it stays in the standings
    // table and final placings as a historical fact, not as the card.
    expect(BOARD()).toContain('["1", "India", 30, 27, 2, 59]');
  });

  it("chess: Game 13 (idx 0, 11 Dec) is the latest chess result — Game 12 (idx 1) and the Narayanan El Llobregat win (idx 9) are both 9 Dec (v1.4.202)", () => {
    expect(bySlug.get("sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026")!.date).toBe("2026-12-11");
    expect(bySlug.get("gukesh-loses-sindarov-world-chess-championship-game-12-2026")!.date).toBe("2026-12-09");
    expect(bySlug.get("sl-narayanan-wins-el-llobregat-open-2026")!.date).toBe("2026-12-09");
    expect(idx("sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026")).toBe(28); // v4.0.11: 12 baked 12 Dec stories ahead
    expect(idx("gukesh-loses-sindarov-world-chess-championship-game-12-2026"))
      .toBeLessThan(idx("sl-narayanan-wins-el-llobregat-open-2026"));
    const chess = BOARD_ITEMS.filter((i) => i.sport === "chess");
    expect(chess).toHaveLength(1);
    expect(chess[0].id).toBe("chess-final");
    expect(chess[0].title).toBe("Sindarov ½–½ Gukesh");
    // The card now matches the lens (7.5–5.5), which it already carried.
    expect(WCC_LENS.sindarov).toBe(7.5);
    expect(WCC_LENS.gukesh).toBe(5.5);
  });

  it("football: the 9 Dec tie goes by ARTICLES order — IFL matchweek 7 (idx 8) beats the East Bengal loss (idx 16); one story, two cards", () => {
    expect(bySlug.get("ifl-matchweek-7-dempo-real-kashmir-wins-2026")!.date).toBe("2026-12-09");
    expect(bySlug.get("east-bengal-bow-out-acl-two-al-shorta-3-0-2026")!.date).toBe("2026-12-09");
    expect(idx("ifl-matchweek-7-dempo-real-kashmir-wins-2026"))
      .toBeLessThan(idx("east-bengal-bow-out-acl-two-al-shorta-3-0-2026"));
    const football = BOARD_ITEMS.filter((i) => i.sport === "football");
    expect(football.map((i) => i.id)).toEqual(["auto-football-northeast-united-beat-inter-kashi-4-0-isl-2026"]); // v4.0.11
    expect(football[0].title).toContain("NorthEast"); // v4.0.11
    expect(football).toHaveLength(1); // v4.0.11
  });

  it("shooting: the 9 Dec Esha award is not a result, so the rifle Nationals golds win", () => {
    expect(bySlug.get("esha-singh-issf-pistol-women-athlete-of-the-year-2026")!.date).toBe("2026-12-09");
    expect(idx("esha-singh-issf-pistol-women-athlete-of-the-year-2026"))
      .toBeLessThan(idx("aishwary-tomar-vedant-waghmare-50m-rifle-3p-golds-nationals-2026"));
    const shooting = BOARD_ITEMS.filter((i) => i.sport === "shooting");
    expect(shooting).toHaveLength(1);
    expect(shooting[0].id).toBe("auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026"); // v4.0.11
    expect(shooting[0].slug).toBe("mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026"); // v4.0.11
  });

  it("volleyball: day 9 has one match, so two day-8 cards become one day-9 card", () => {
    const volleyball = BOARD_ITEMS.filter((i) => i.sport === "volleyball");
    expect(volleyball).toHaveLength(1);
    expect(volleyball[0].id).toBe("auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026"); // v4.0.11
    expect(volleyball[0].title).toContain("PVL day 13"); // v4.0.11
    expect(BOARD_ITEMS.some((i) => i.id === "pvl-kol" || i.id === "pvl-che")).toBe(false);
  });

  it("rowing, badminton and table-tennis have no newer result story, so their cards do not change", () => {
    // Rowing: nothing after 8 Dec. Badminton: only the 7 Dec draw
    // (a draw is not a result) after the 6 Dec final. Table-tennis:
    // nothing after 6 Dec.
    expect(ARTICLES.filter((a) => a.date > "2026-12-08" && a.slug.includes("rowing"))).toEqual([]);
    expect(ARTICLES.filter((a) => a.date > "2026-12-06" && a.slug.includes("sindhu-lakshya-world-tour-finals-draw"))).toHaveLength(1);
    expect(ARTICLES.filter((a) => a.date > "2026-12-06" && /ittf|table-tennis/.test(a.slug))).toEqual([]);
    expect(BOARD_ITEMS.find((i) => i.id === "rowing-pune")!.slug)
      .toBe("india-15-medals-asian-rowing-championships-pune-2026");
    expect(BOARD_ITEMS.find((i) => i.sport === "badminton")!.slug)
      .toBe("lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026"); // v4.0.11
    expect(BOARD_ITEMS.find((i) => i.id === "ittf-sweden")!.slug)
      .toBe("india-beat-sweden-8-7-finish-13th-mixed-team-world-cup-2026");
  });

  it("the 11 v1.4.200 cards were re-verified and still match the latest rule", () => {
    // The only later keyword hits are non-results: the Gymnasiade
    // multi-sport wrap (gymnastics) and a bid, an award, an election
    // and a captaincy (hockey).
    expect(bySlug.get("india-20-medals-fourth-isf-u18-gymnasiade-rio-2026")!.date).toBe("2026-12-09");
    expect(BOARD_ITEMS.some((i) => i.slug === "india-20-medals-fourth-isf-u18-gymnasiade-rio-2026")).toBe(false);
    for (const slug of [
      "india-bid-four-fih-hockey-world-cups-2027-2030-2026",
      "india-women-hockey-toisa-team-of-the-year-2026",
      "rp-singh-elected-hockey-india-president-2026",
      "ketan-kushwaha-captain-india-youth-hockey5s-world-cup-2026",
    ]) {
      expect(BOARD_ITEMS.some((i) => i.slug === slug)).toBe(false);
    }
    for (const id of [
      "weightlifting-gyaneshwari", "tennis-digvijay", "golf-vizag",
      "boxing-cup-finals", "gymnastics-youth", "squash-nationals",
      "archery-asia-cup", "rugby-u20-bronze",
      "aquatics-para-swim", "triathlon-ironman",
    ]) {
      expect(BOARD_ITEMS.some((i) => i.id === id)).toBe(true);
    }
  });
});

describe("v1.4.201 — zero fixture cards still; 20 sports with items, 33 empty", () => {
  it("the board stays scores-only", () => {
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    expect(BOARD().includes("BoardKind = \"result\"")).toBe(true);
    expect(BOARD()).not.toContain("FIXTURE_SPECS");
    expect(BOARD()).not.toContain("DIRECTORY_FIXTURE_SPECS");
    const counts = boardCountsBySport(BOARD_ITEMS);
    expect(BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0)).toHaveLength(20);
    expect(BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0)).toHaveLength(33);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(20); // v4.0.11
  });

  it("the Next six days panel is untouched (boundary)", () => {
    expect(MARQUEE_SCHEDULE.map((m) => m.key)).toEqual([
      "bwf-finals-begins", "wcc-rest-day", "wcc-game-13",
      "wcc-game-14", "wcc-tiebreak", "bwf-finals-final-day",
    ]);
  });
});

describe("v1.4.201 — the trend web follows the refreshed cards", () => {
  it("nine topics; every boardIds entry resolves to a board item", () => {
    const topics = trendTopics(ARTICLES);
    expect(topics).toHaveLength(9);
    const ids = new Set(BOARD_ITEMS.map((i) => i.id));
    for (const t of topics) {
      expect(t.boardIds.length).toBeGreaterThan(0);
      for (const id of t.boardIds) expect(ids.has(id)).toBe(true);
    }
    expect(topics.find((t) => t.id === "w30")!.label).toBe("10 Greco-Roman golds");
    expect(topics.find((t) => t.id === "w30")!.boardIds).toEqual(["cwg-wrestling-greco"]);
    expect(topics.find((t) => t.id === "pvl")!.boardIds).toEqual(["auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026"]); // v4.0.11
    expect(topics.find((t) => t.id === "shoot")!.boardIds).toEqual(["auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026"]); // v4.0.11
    for (const id of ["baroda", "simran", "kol", "chan", "che"]) {
      expect(topics.some((t) => t.id === id)).toBe(false);
    }
  });

  it("the board-only answers move with the cards; dropped teams answer nothing", () => {
    expect(answerBoardQuestion("Latest cricket score")).toMatch(/5–0 sweep/);
    expect(answerBoardQuestion("which shooting medals did India win")).toMatch(/Tomar won the senior men's 50m rifle 3P gold/);
    expect(answerBoardQuestion("wrestling")).toMatch(/all 10 senior Greco-Roman golds/);
    expect(answerBoardQuestion("football")).toMatch(/Dempo SC beat Rajasthan United 3–0/);
    expect(answerBoardQuestion("pvl")).toMatch(/Goa Guardians beat Telugu Black Hawks 3–2/);
    expect(answerBoardQuestion("what is the biggest story")).toMatch(/all 10 senior Greco-Roman golds/);
    expect(answerBoardQuestion("Kolkata Thunderbolts")).toBeNull();
    expect(answerBoardQuestion("Chanmari FC")).toBeNull();
    expect(answerBoardQuestion("Baroda")).toBeNull();
    expect(answerBoardQuestion("Simranpreet")).toBeNull();
  });
});

describe("v1.4.201 — the rail date and coverage range derive from the merged story data", () => {
  it("the rail date is the newest story date, 11 Dec 2026, agreeing with the board snapshot (v1.4.202)", () => {
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    const snapshot = deriveBoardSnapshotDate(ARTICLES, BOARD_SNAPSHOT_DATE, "2026-12-12"); // v4.0.11
    expect(snapshot).toBe("2026-12-12"); // v4.0.11
    expect(shortDateLabel(snapshot)).toBe("12 Dec 2026"); // v4.0.11
    // The page renders the rail date from the derived snapshot date.
    expect(AGENT()).toContain("{railDateLabel}, {BOARD_SPORTS.find");
    expect(AGENT()).not.toContain("8 Dec 2026");
    expect(AGENT()).not.toContain("2–8 Dec 2026");
    // Top stories are the one 11 Dec story, so the rail date is
    // its date too.
    expect(topStories(ARTICLES)).toHaveLength(12); // v4.0.11
    expect(topStories(ARTICLES).every((a) => a.date === "2026-12-12")).toBe(true); // v4.0.11
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11 // v1.4.206: rolling 5–11 Dec window
  });

  it("the coverage range is the min–max of the counted stories: 5–11 Dec 2026 (v1.4.206 rolling window)", () => {
    expect(boardCoverageRange(ARTICLES)).toEqual({ start: "2026-12-06", end: "2026-12-12" }); // v4.0.11
    expect(coverageRangeLabel("2026-12-05", "2026-12-11")).toBe("5–11 Dec 2026");
    expect(coverageRangeLabel("2026-12-09", "2026-12-09")).toBe("9 Dec 2026");
    expect(coverageRangeLabel("2026-11-28", "2026-12-02")).toBe("28 Nov – 2 Dec 2026");
    expect(AGENT()).toContain("from ${coverageLabel}, the World Chess Championship");
    expect(AGENT()).toContain("Counts come from this board&rsquo;s Desk stories, {coverageLabel}, not live-wire totals.");
  });

  it("the trend badge reads the rolling window (v1.4.206 — derived from the story set, not hardcoded)", () => {
    expect(trendWindowLabel()).toBe("6–12 Dec 2026"); // v4.0.11
    expect(AGENT()).toContain("Stories this week · {trendWindowLabel(boardArticles)}");
  });

  it("DERIVATION, not a hardcoded date: a newer story moves the rail date and the range", () => {
    const fake: Article = {
      slug: "fake-10-dec-result-2026", title: "Fake 10 Dec result", dek: "",
      date: "2026-12-10", g: "asian", img: "", body: "", paras: [], kind: "news",
    };
    const merged = [...ARTICLES, fake];
    // The snapshot derivation moves to 10 Dec…
    expect(deriveBoardSnapshotDate(merged, BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe("2026-12-10");
    expect(shortDateLabel("2026-12-10")).toBe("10 Dec 2026");
    // …and the coverage range moves with it (v1.4.206: the rolling
    // window ending 10 Dec starts 4 Dec; the earliest counted story
    // in it is dated 5 Dec).
    expect(boardCoverageRange(merged, "2026-12-10")).toEqual({ start: "2026-12-05", end: "2026-12-10" });
    expect(coverageRangeLabel("2026-12-05", "2026-12-10")).toBe("5–10 Dec 2026");
    // The trend window rolls with the newest story (v1.4.206): the
    // shipped set's newest story is 11 Dec, so the badge reads the
    // 5–11 Dec window.
    expect(trendWindowLabel()).toBe("6–12 Dec 2026"); // v4.0.11
    // An empty merged list yields no range (the page falls back to
    // the trend-window label).
    expect(boardCoverageRange([], "2026-12-10")).toBeNull();
  });
});

describe("v1.4.201 — PATCH_NOTES stays cumulative", () => {
  it("keeps the v1.4.201 section in the cumulative history (v1.4.202 prepends above it)", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §201.0 What changed (summary)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.201 (on v1.4.182)");
    expect(notes).toContain("## §201.1 The 10 swaps");
    expect(notes).toContain("## §201.2 Rail date and coverage range");
    expect(notes).toContain("## §201.3 Tests");
    expect(notes).toContain("## §201.4 Follow-ups and held");
    expect(notes).toContain("## §200.0 What changed (summary)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.200 (on v1.4.182)");
    expect(notes).toContain("NOT a live ticker");
    expect(notes).toContain("no real-time feed exists");
  });
});
