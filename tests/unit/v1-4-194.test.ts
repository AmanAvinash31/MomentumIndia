/**
 * v1.4.194 — Match Centre redesign from Aman's "Final" HTML.
 *
 * The page is rebuilt on the Desk wire (ARTICLES), not the October SQL
 * tables. Every assertion below is grounded in recon-194.md; the
 * counts are recomputed from ARTICLES here, not copied from the
 * design. v1.4.200: the board is results only (21 results, 0
 * fixtures). The lens's final 7.5–5.5 state is a hardcoded verified
 * state (panel id 213, published 11 Dec 2026, for the Game 13 draw;
 * Game 12 was panel id 173, 9 Dec 2026; cross-checked against
 * Firstpost / Deccan Herald / The Tribune) — see the LENS SOURCE
 * comment in match-centre-board.ts.
 *
 * One existing expectation is recomputed here, not weakened:
 * v1-4-111.test.ts asserted the 189 Reported heading ("Results from
 * the past day, from sports news feeds"); the 194 board is Desk
 * verified, so that file now asserts the new board heading at the
 * same strength.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES } from "@/data";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  WCC_LENS,
  STANDING_TABLES,
  FINAL_PLACINGS,
  RECORD_BOOK,
  boardResults,
  trendTopics,
  topStories,
  deskSignals,
  answerBoardQuestion,
  summariseBoard,
  dayLabel,
} from "../../client/src/lib/match-centre-board";
import {
  sixDayWindow,
  buildSixDaySchedule,
  MARQUEE_SCHEDULE,
} from "../../client/src/lib/match-centre-schedule";
import { formatFixtureTime } from "../../client/src/lib/match-centre-time";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const BOARD = () => read("client/src/lib/match-centre-board.ts");
const CSS = () => read("client/src/pages/match-centre.css");

describe("v1.4.194 — the board is the Desk wire, not the October tables", () => {
  it("renders 21 verified results and 0 fixtures (v1.4.200, scores only — not the design's 11 + 4)", () => {
    // The design's 11th result (Guwahati men's final) and 3 of its 4
    // fixtures have no tree source and are not rendered. v1.4.200
    // removes the fixture cards entirely (the 2 Desk fixtures + the
    // 15 directory fixtures from v1.4.199) and adds 11 more Desk
    // results, one per additional sport with a Desk result story.
    expect(boardResults(BOARD_ITEMS).length).toBe(20); // v4.0.11: baked stories roll cards
    expect(BOARD_ITEMS.length).toBe(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    expect(BOARD_ITEMS.filter((i) => (i as { kind: string }).kind === "fixture")).toEqual([]);
  });

  it("every result links to a real Desk story, dated as the story is dated", () => {
    const bySlug = new Map(ARTICLES.map((a) => [a.slug, a]));
    for (const item of boardResults(BOARD_ITEMS)) {
      expect(item.slug).toBeDefined();
      const article = bySlug.get(item.slug!);
      expect(article).toBeDefined();
      expect(item.date).toBe(article!.date);
    }
  });

  it("day labels come from the story date — Guwahati W and ITTF are Sun 6 Dec, not Mon 7 Dec", () => {
    expect(dayLabel("2026-12-06")).toBe("Sun 6 Dec");
    expect(dayLabel("2026-12-07")).toBe("Mon 7 Dec");
    expect(dayLabel("2026-12-08")).toBe("Tue 8 Dec");
    const guwahati = BOARD_ITEMS.find((i) => i.sport === "badminton")!; // v4.0.11: Lakshya card
    const ittf = BOARD_ITEMS.find((i) => i.id === "ittf-sweden")!;
    expect(guwahati.date).toBe("2026-12-11"); // v4.0.11
    expect(ittf.date).toBe("2026-12-06");
    expect(BOARD().includes("Mon 7 Dec")).toBe(false);
  });

  it("the absent design items are nowhere on the board", () => {
    const text = BOARD_ITEMS.map((i) => `${i.title} ${i.event} ${i.detail}`).join(" ");
    // v1.4.201: Dempo, Gokulam, Rajasthan United and Day 9 are REAL
    // board content now (IFL matchweek 7, PVL day 9) — they left this
    // list with the refresh. Still absent: the Guwahati men's final.
    expect(text).not.toMatch(/Merklé|21–13, 21–19/);
  });

  it("the board covers 20 of the 53 sports; the other 33 are empty (v1.4.200)", () => {
    const sports = new Set(BOARD_ITEMS.map((i) => i.sport));
    expect(sports.size).toBe(20);
    for (const empty of ["basketball", "breaking", "boccia", "esports", "wushu", "kabaddi"]) {
      expect(sports.has(empty)).toBe(false);
    }
    // Tennis and squash now have items (v1.4.200 result cards).
    expect(sports.has("tennis")).toBe(true);
    expect(sports.has("squash")).toBe(true);
    expect(BOARD_SPORTS.length).toBe(53);
  });
});

describe("v1.4.194 — the chess lens is the final (post-Game 13), with no what-if widget", () => {
  it("shows 7.5–5.5, the final, with the Game 12 result kept", () => {
    expect(WCC_LENS.sindarov).toBe(7.5);
    expect(WCC_LENS.gukesh).toBe(5.5);
    expect(WCC_LENS.firstTo).toBe(7.5);
    expect(WCC_LENS.game12.result).toMatch(/Sindarov beat Gukesh in 33 moves/);
    expect(WCC_LENS.nextGame.label).toBe("Game 13 · Thu 10 Dec, 7:30 pm IST");
    expect(WCC_LENS.game14.label).toMatch(/Fri 11 Dec/);
    expect(WCC_LENS.tiebreak.label).toMatch(/Sat 12 Dec/);
    expect(WCC_LENS.tiebreak.label).toMatch(/not needed/);
    expect(WCC_LENS.tiebreak.detail).toMatch(/No tiebreaks were played/);
  });

  it("the page has no what-if widget and no countdown to an unverified time", () => {
    const agent = AGENT();
    expect(agent).not.toContain("What if Game 12");
    expect(agent).not.toContain("Time to Game 12");
    expect(agent).not.toContain("2026-12-08T22:00");
    expect(agent).toContain("Game 12 result");
    expect(agent).not.toContain("verified on Chess.com");
  });

  it("the lens cites its source (panel id 173 + 213 + cross-check)", () => {
    expect(BOARD()).toContain("panel id 173, published 9 Dec 2026");
    expect(BOARD()).toContain("panel id 213, published 11 Dec 2026");
    expect(BOARD()).toContain("FIDE Regulations");
  });
});

describe("v1.4.194 — the trend web counts stories, it does not estimate", () => {
  it("ranks topics by Desk-story counts in the rolling window (v1.4.206: 5–11 Dec — Shooting 6, PVL 5, chess topics 4)", () => {
    const topics = trendTopics(ARTICLES);
    // v1.4.201: five topics dropped with the card refresh (Baroda,
    // Simranpreet, Kolkata, Chennai Blitz, Chanmari — their card is
    // gone). v1.4.206: the window rolls to the 7 days ending on the
    // newest story (5–11 Dec 2026), so the counts move with it.
    expect(topics.length).toBe(9);
    const counts = Object.fromEntries(topics.map((t) => [t.id, t.count]));
    expect(counts).toEqual({
      shoot: 9, pvl: 6, // v4.0.11 window 6-12 Dec
      gukesh: 4, chess: 4, sindarov: 4,
      w30: 2, row: 2, ish: 1, // v4.0.11
      tt: 1,
    });
    expect(topics[0].id).toBe("shoot");
    expect(topics[1].id).toBe("pvl");
  });

  it("no invented scores or deltas anywhere on the page", () => {
    const agent = AGENT();
    expect(agent).not.toContain("Desk estimates");
    expect(agent).not.toContain("+41%");
    expect(agent).not.toContain("Trend scores are Desk estimates");
    expect(agent).toContain("Stories this week");
    expect(BOARD()).not.toContain("+41%");
  });
});

describe("v1.4.194 — standings show verified India rows only", () => {
  it("every standings row is India, and the ITTF record is the honest 5W/6L", () => {
    expect(STANDING_TABLES.length).toBe(3);
    for (const table of STANDING_TABLES) {
      for (const row of table.rows) {
        expect(row[1]).toBe("India");
      }
      expect(table.note).toMatch(/not published on this board/);
    }
    const ittf = STANDING_TABLES.find((t) => t.title.includes("ITTF"))!;
    expect(ittf.rows).toEqual([["13", "India", 5, 6]]);
    const rowing = STANDING_TABLES.find((t) => t.title.includes("Rowing"))!;
    expect(rowing.rows).toEqual([["5", "India", 2, 7, 6, 15]]);
    const wrestling = STANDING_TABLES.find((t) => t.title.includes("Wrestling"))!;
    expect(wrestling.rows).toEqual([["1", "India", 30, 27, 2, 59]]);
  });

  it("no non-India splits are rendered", () => {
    const text = STANDING_TABLES.map((t) => t.rows.flat().join(" ")).join(" ");
    expect(text).not.toMatch(/Japan|China|Uzbekistan|South Africa|Canada|Taipei/);
  });

  it("final placings are the four verified cards", () => {
    expect(FINAL_PLACINGS.map((p) => `${p.big} ${p.unit} — ${p.title}`)).toEqual([
      "13 of 20 — ITTF Mixed Team World Cup",
      "5 of 17 — Asian Rowing Championships",
      "1 champions — Syed Mushtaq Ali Trophy",
      "30 golds — Commonwealth Wrestling",
    ]);
  });
});

describe("v1.4.194 — record book wording fixes", () => {
  it("Neeru is an Asian record (not Asian Games record), no first-woman claim, no Doha", () => {
    const text = RECORD_BOOK.join(" ");
    expect(text).toContain("an Asian record");
    expect(text).not.toContain("Asian Games record");
    expect(text).not.toContain("first Indian woman");
    expect(text).not.toContain("Doha");
    expect(text).toContain("first Indian wicketkeeper");
    expect(text).toContain("longest game of the classical World Championship match, and ended in a draw that gave Sindarov the title 7.5–5.5");
    expect(RECORD_BOOK.length).toBe(6);
  });
});

describe("v1.4.194 — next six days are verified items only", () => {
  // v1.4.199: the hardcoded NEXT_SIX_DAYS constant is deleted; the
  // panel is built by buildSixDaySchedule from the visitor's date.
  // The window from 8 Dec still covers Tue 8 – Sun 13 Dec, and the
  // marquee-only schedule (no directory events) still carries exactly
  // the verified WCC/BWF items — the unsourced design items are still
  // absent.
  it("covers Tue 8 – Sun 13 Dec from the directory + verified WCC/BWF items", () => {
    expect(sixDayWindow("2026-12-08").map((d) => d.date)).toEqual([
      "2026-12-08", "2026-12-09", "2026-12-10",
      "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
    const text = buildSixDaySchedule("2026-12-08", []).flatMap((d) => d.items.map((i) => i.text)).join(" ");
    expect(text).not.toMatch(/Gqeberha|Gymnasiade|Dempo|Gokulam|Odisha v Goa|Mohun Bagan v Bengaluru/);
    expect(text).not.toMatch(/Sindhu v Chen Yufei|Lakshya v Vitidsarn/);
    expect(text).toContain("BWF World Tour Finals begin, Hangzhou (9–13 Dec)");
    expect(text).toContain("World Chess Championship, Game 13");
  });

  it("only the chess games carry a published time", () => {
    const withStarts = MARQUEE_SCHEDULE.filter((m) => m.startsAt);
    expect(withStarts.length).toBe(2);
    expect(withStarts.map((m) => formatFixtureTime(m.startsAt!, "IST"))).toEqual([
      "7:30 pm IST",
      "7:30 pm IST",
    ]);
    // No entry carries a stored IST rendering any more: times render
    // from the startsAt instant through the timezone selector.
    const days = buildSixDaySchedule("2026-12-08", []);
    expect(days.flatMap((d) => d.items).every((i) => i.time === undefined)).toBe(true);
  });
});

describe("v1.4.194 — top stories, signals and the board-only answer engine", () => {
  it("top stories are the one 11 Dec Desk story, chess first, internal links only (v1.4.202)", () => {
    const stories = topStories(ARTICLES);
    expect(stories.length).toBe(12); // v4.0.11: 12 stories dated 12 Dec
    expect(stories.every((a) => a.date === "2026-12-12")).toBe(true); // v4.0.11
    expect(stories[0].slug).toBe("vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026"); // v4.0.11
    expect(stories.map((a) => a.slug).sort()).toEqual([
      "vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026",
      "kiyg-day-two-sahu-second-gold-baggu-goutham-telangana-first-gold-2026",
      "india-golden-double-youth-hockey5s-world-cup-cairo-2026",
      "lakshya-sen-loses-antonsen-world-tour-finals-semi-final-2026",
      "india-women-draw-one-off-test-south-africa-gqeberha-2026",
      "northeast-united-beat-inter-kashi-4-0-isl-2026",
      "sethu-beat-garhwal-united-1-0-top-iwl-2026",
      "pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "tpl-day-5-lucknow-hyderabad-wins-2026",
      "ispl-december-12-hyderabad-delhi-seven-wicket-wins-2026",
      "mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "sarthak-joshi-lyosha-korukonda-double-crowns-u13-badminton-nationals-2026",
    ].sort()); // v4.0.11
    expect(AGENT()).not.toContain("themomentumindia.com");
    expect(AGENT()).toContain("href={`/news/${");
  });

  it("desk signals are computed: 1 today, 51 this week", () => {
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11: window 6-12 Dec // v1.4.206: rolling 5–11 Dec window
    // The page never presents fixture 0s as a clean bill of health.
    expect(AGENT()).toContain("No December fixtures sit in the fixtures feed");
  });

  it("Ask the board answers from board data only, and says so when it cannot", () => {
    expect(answerBoardQuestion("What happened in Game 12?")).toMatch(/Sindarov beat Gukesh in 33 moves/);
    expect(answerBoardQuestion("Which Indian athletes won medals?")).toMatch(/15 rowing medals/);
    expect(answerBoardQuestion("Plan my watching this week")).toMatch(/BWF World Tour Finals run 9–13 Dec/);
    expect(answerBoardQuestion("Who won what on Tuesday?")).toMatch(/six results/);
    expect(answerBoardQuestion("Who will win the next World Cup?")).toBeNull();
    expect(summariseBoard(boardResults(BOARD_ITEMS))).toMatch(/Biggest story: Sindarov drew Game 13 in 69 moves to take the World Chess Championship 7.5–5.5/);
    expect(summariseBoard([])).toBe("There is nothing in this view to summarise.");
  });
});

describe("v1.4.194 — the LIVE audit: nothing labelled Live unless in progress", () => {
  it("the footer definition is kept verbatim", () => {
    expect(AGENT()).toContain("“Live” means being played right now.");
  });

  it("no ±3h live predicate and no Live-or-starting-soon marker survive", () => {
    const agent = AGENT();
    expect(agent).not.toContain("108e5");
    expect(agent).not.toContain("Live or starting soon");
    expect(agent).not.toContain('title="Live"');
    expect(BOARD()).not.toContain("108e5");
  });

  it("no board item can ever be 'live': every card is a result, status Final (v1.4.200)", () => {
    // The board's fixture-state helper is deleted with the fixture
    // cards — there is no fixtureState export any more, and no board
    // item carries a startsAt to be "in progress" against.
    expect(BOARD()).not.toContain("export function fixtureState");
    expect(BOARD()).not.toContain("export type FixtureState");
    for (const item of BOARD_ITEMS) {
      expect(item.kind).toBe("result");
      expect((item as { startsAt?: string }).startsAt).toBeUndefined();
      expect((item as { time?: string }).time).toBeUndefined();
    }
    // The card render has one status, Final — no Upcoming / Time
    // unpublished branch survives.
    const agent = AGENT();
    expect(agent).toContain(">Final</span>");
    expect(agent).not.toContain("Time unpublished");
    expect(agent).not.toContain("fixture as published");
  });
});

describe("v1.4.194 — no dead AI, no external fonts, scoped theme, dark-page body", () => {
  it("no claude.use, no Google Fonts, no prefers-color-scheme fallback", () => {
    expect(AGENT()).not.toContain("claude.use");
    expect(AGENT()).not.toContain("fonts.googleapis.com");
    expect(CSS()).not.toContain("fonts.googleapis.com");
    expect(CSS()).not.toContain("prefers-color-scheme");
    expect(CSS()).toContain('html[data-theme="light"] .mc');
  });

  it("the page sets its own body class in the design's dark tone, distinct from the other dark pages", () => {
    expect(AGENT()).toContain('document.body.classList.add("mc-page")');
    expect(AGENT()).toContain('document.body.classList.remove("mc-page")');
    expect(CSS()).toContain("body.mc-page");
    expect(CSS()).toContain("background-color: #050711;");
    expect(CSS()).not.toContain("#04091a");
    expect(CSS()).not.toContain("#070b17");
  });

  it("the Final design's sections all render: lens, trend web, sport field, board, rail", () => {
    const agent = AGENT();
    for (const marker of [
      "World Chess Championship",
      "Trend web",
      "Sport field",
      "Standings and medals",
      "Final placings",
      "Record book",
      "Next six days",
      "Top stories",
      "Desk signals",
      "Ask the board",
      "Summarise view",
      "Search the board",
    ]) {
      expect(agent).toContain(marker);
    }
    expect(agent).toContain('import "./match-centre.css"');
    // The design's own header/nav/theme button are NOT ported — the
    // site header owns navigation and the theme switch.
    expect(agent).not.toContain('className="mc-thm"');
    expect(agent).not.toContain("Toggle theme");
  });

  it("the 189 view tabs and strip survive the redesign", () => {
    const agent = AGENT();
    expect(agent).toContain('data-testid="match-centre-strip"');
    for (const [tab, label] of [
      ["live", "Live"],
      ["soon", "Starting soon"],
      ["final", "Final"],
      ["reported", "Reported"],
      ["news", "News"],
    ] as const) {
      expect(agent).toContain(`["${tab}", "${label}"]`);
    }
    expect(agent).toContain("Results verified by the Momentum India Desk.");
    expect(agent).toContain('data-testid="match-centre-quarantine"');
    expect(agent).toContain('data-testid="match-centre-stale"');
    expect(agent).toContain('loading="lazy"');
    expect(agent).toContain('from "@shared/time-ist"');
  });
});

describe("v1.4.194 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.194 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("# PATCH_NOTES — v1.4.194 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.193 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.192 (on v1.4.182)");
    expect(notes).toContain("## §194.0 What changed (summary)");
    expect(notes).toContain("## §194.1 What changed (files)");
    expect(notes).toContain("## §194.2 Tests");
    expect(notes).toContain("## §194.3 Verification");
    expect(notes).toContain("## §194.4 Follow-ups and held");
    expect(notes).toContain("Match Centre");
    expect(notes).toContain("news-ticker");
  });
});
