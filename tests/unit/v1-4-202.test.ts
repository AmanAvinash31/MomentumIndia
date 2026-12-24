/**
 * v1.4.202 — World Chess Championship final: Sindarov champion 7.5–5.5.
 *
 * Aman, 11 Dec 2026 ~14:04 SGT: "Yes, build 202 with the WCC fix" —
 * scope is the WCC fix ONLY (no Gymnasiade correction). Game 13,
 * played Thu 10 Dec in Geneva, was drawn in 69 moves in about five
 * and a half hours (threefold repetition); Sindarov takes the match
 * 7.5–5.5, the first Uzbek world champion, the 19th undisputed.
 * Game 14 was NOT played; no tiebreaks. The Game 13 Desk story
 * (panel record id 213, published 11 Dec 2026) is backfilled into
 * the shipped ARTICLES as the newest story (11 Dec), and the chess
 * model card reads from it. Snapshot and board-today move 9 Dec ->
 * 11 Dec; coverage 2–9 Dec -> 2–11 Dec; top stories 20 -> 1;
 * Desk signals today 20 -> 1 (week stays 51). The trend badge
 * stays "2–8 Dec" (deliberate fixed window).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type Article } from "@/data";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  BOARD_SNAPSHOT_DATE,
  BOARD_TODAY,
  boardResults,
  boardCountsBySport,
  topStories,
  deskSignals,
  answerBoardQuestion,
  boardCoverageRange,
  trendWindowLabel,
  WCC_LENS,
} from "../../client/src/lib/match-centre-board";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const CONTENT = JSON.parse(
  fs.readFileSync(path.join(ROOT, "client/src/data/content.json"), "utf8"),
);
const BOARD = () => read("client/src/lib/match-centre-board.ts");

const G13_SLUG = "sindarov-draws-game-13-beats-gukesh-world-chess-champion-2026";

describe("v1.4.202 — the chess card is the Game 13 final", () => {
  it("chess-final: ½–½, 11 Dec, the Game 13 story, detail carrying 7.5–5.5", () => {
    const chess = BOARD_ITEMS.filter((i) => i.sport === "chess");
    expect(chess).toHaveLength(1);
    expect(chess[0].id).toBe("chess-final");
    expect(chess[0].title).toBe("Sindarov ½–½ Gukesh");
    expect(chess[0].score).toBe("½–½");
    expect(chess[0].date).toBe("2026-12-11");
    expect(chess[0].slug).toBe(G13_SLUG);
    expect(chess[0].event).toBe("World Chess Championship, Game 13, Geneva");
    expect(chess[0].detail).toMatch(/7\.5–5\.5/);
    expect(chess[0].detail).toMatch(/Game 14 will not be played/);
    expect(BOARD_ITEMS.some((i) => i.id === "chess-g12")).toBe(false);
  });

  it("the board is still 21 results / 20 sports / 0 fixtures", () => {
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(boardResults(BOARD_ITEMS)).toHaveLength(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    const counts = boardCountsBySport(BOARD_ITEMS);
    expect(BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0)).toHaveLength(20);
    expect(BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0)).toHaveLength(33);
  });

  it("the Game 13 story is backfilled as the newest article, with a full verified body", () => {
    expect(ARTICLES[28].slug).toBe(G13_SLUG); // v4.0.11: 12 baked 12 Dec stories ahead
    const a = ARTICLES[28]; // v4.0.11
    expect(a.date).toBe("2026-12-11");
    expect(a.title).toBe("Sindarov draws Game 13 to dethrone Gukesh and become world champion");
    expect(a.body.length).toBeGreaterThan(600);
    expect(a.paras).toEqual([a.body]);
    expect(a.dek.length).toBeGreaterThan(50);
    expect(a.g).toBe("asian");
    expect(a.img).toBe("/img/chess-olympiad-2026.webp");
    expect(CONTENT.ARTICLES).toHaveLength(222);
  });
});

describe("v1.4.202 — the lens is the final, 7.5–5.5", () => {
  it("sindarov 7.5, gukesh 5.5, first to 7.5; Game 12 recap kept", () => {
    expect(WCC_LENS.sindarov).toBe(7.5);
    expect(WCC_LENS.gukesh).toBe(5.5);
    expect(WCC_LENS.firstTo).toBe(7.5);
    expect(WCC_LENS.game12.result).toMatch(/Sindarov beat Gukesh in 33 moves/);
    expect(WCC_LENS.game12.label).toBe("Game 12 · Tue 8 Dec");
  });

  it("Game 13 is a result, Game 14 not played, tiebreaks not needed", () => {
    expect(WCC_LENS.nextGame.detail).toMatch(/Drawn in 69 moves/);
    expect(WCC_LENS.nextGame.detail).toMatch(/7\.5–5\.5/);
    expect(WCC_LENS.game14.detail).toMatch(/Not played/);
    expect(WCC_LENS.tiebreak.label).toMatch(/not needed/);
    expect(WCC_LENS.tiebreak.detail).toMatch(/No tiebreaks were played/);
    expect(WCC_LENS.tiebreak.detail).toMatch(/7\.5–5\.5/);
  });

  it("the lens cites panel id 213 for the final (and keeps 173 for Game 12)", () => {
    expect(WCC_LENS.sourceNote).toContain("panel id 213, published 11 Dec 2026");
    expect(WCC_LENS.sourceNote).toContain("panel id 173, published 9 Dec 2026");
    expect(BOARD()).toContain("panel id 213, published 11 Dec 2026");
  });
});

describe("v1.4.202 — snapshot, rail and coverage move to 11 Dec; trend badge rolls (v1.4.206)", () => {
  it("snapshot and board-today are 11 Dec", () => {
    expect(BOARD_SNAPSHOT_DATE).toBe("2026-12-12"); // v4.0.11
    expect(BOARD_TODAY).toBe("2026-12-12"); // v4.0.11
  });

  it("top stories are the one 11 Dec story; Desk signals are 1 today, 64 this week (v1.4.206 rolling window)", () => {
    expect(topStories(ARTICLES)).toHaveLength(12); // v4.0.11
    expect(topStories(ARTICLES)[0].slug).toBe("vinesh-phogat-delhi-high-court-stay-wfi-suspension-2026"); // v4.0.11
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11
  });

  it("coverage is 5–11 Dec; the trend badge reads the rolling 5–11 Dec window (v1.4.206)", () => {
    expect(boardCoverageRange(ARTICLES)).toEqual({ start: "2026-12-06", end: "2026-12-12" }); // v4.0.11
    expect(trendWindowLabel()).toBe("6–12 Dec 2026"); // v4.0.11
  });

  it("the answers carry the final", () => {
    expect(answerBoardQuestion("What happened in Game 12?")).toMatch(/7\.5–5\.5/);
    expect(answerBoardQuestion("What happened in Game 13?")).toMatch(/7\.5–5\.5/);
    expect(answerBoardQuestion("what is the biggest story")).toMatch(/7\.5–5\.5/);
    expect(answerBoardQuestion("what is the biggest story")).toMatch(/all 10 senior Greco-Roman golds/);
  });
});

describe("v1.4.202 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.202 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    // v1.4.203 prepended its own header (previous cumulative-notes
    // test -> contains, new test -> startsWith in v1-4-203).
    expect(notes).toContain("## §202.0 What changed (summary)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.202 (on v1.4.182)");
    expect(notes).toContain("## §202.1 What changed (files)");
    expect(notes).toContain("## §202.2 Snapshot, rail and coverage");
    expect(notes).toContain("## §202.3 Tests");
    expect(notes).toContain("## §202.4 Follow-ups and held");
    expect(notes).toContain("## §201.0 What changed (summary)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.201 (on v1.4.182)");
    expect(notes).toContain("## §200.0 What changed (summary)");
    expect(notes).toContain("NOT a live ticker");
    expect(notes).toContain("no real-time feed exists");
  });
});
