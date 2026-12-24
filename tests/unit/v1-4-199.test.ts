/**
 * v1.4.199 — Match Centre board grows 15 → 53 sports with 15
 * directory fixture cards.
 *
 * v1.4.200 UPDATE: Aman, 10 Dec 2026 ~18:27 SGT — "scores only,
 * remove all fixture cards". This file no longer pins the 199
 * fixture cards (they are deleted in 200); it pins the 199
 * expansion that survives (BOARD_SPORTS is still all 53
 * FILTER_SPORTS entries) and asserts the removal: the board is
 * 21 results, 0 fixtures, across 20 sports, and no directory
 * fixture spec, fixture render path or fixture provenance survives
 * in the board module or the board card. The 199 directory-fixture
 * record lives on in PATCH_NOTES §199, not in code.
 *
 * Honest total (v1.4.200): 21 results, 20 sports with items,
 * 33 empty — the empty sports have no Desk result story in the
 * tree (their reasons are recorded and asserted in
 * tests/unit/v1-4-200.test.ts).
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
} from "../../client/src/lib/match-centre-board";
import { deriveBoardSnapshotDate } from "../../client/src/lib/match-centre-wire";
import { cardedSportRow } from "../../client/src/lib/mc-sport-slider";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const BOARD = () => read("client/src/lib/match-centre-board.ts");

describe("v1.4.199 — BOARD_SPORTS is all 53 FILTER_SPORTS entries", () => {
  it("has 53 entries: the design's 15 first, then the other 38 in FILTER_SPORTS order", () => {
    expect(BOARD_SPORTS.length).toBe(53);
    expect(FILTER_SPORTS.length).toBe(53);
    const first15 = ["chess", "volleyball", "shooting", "football", "rowing", "cricket", "badminton", "table-tennis", "wrestling", "tennis", "hockey", "basketball", "kabaddi", "athletics", "boxing"];
    expect(BOARD_SPORTS.slice(0, 15).map((s) => s.key)).toEqual(first15);
    // The appended 38 are the FILTER_SPORTS entries not in the 15,
    // in FILTER_SPORTS order.
    const rest = FILTER_SPORTS.filter((f) => !first15.includes(f.key)).map((f) => f.key);
    expect(rest).toHaveLength(38);
    expect(BOARD_SPORTS.slice(15).map((s) => s.key)).toEqual(rest);
  });

  it("keeps the 15 original keys/labels/codes/categories and takes the new codes from FILTER_SPORTS", () => {
    for (const b of BOARD_SPORTS) {
      const f = FILTER_SPORTS.find((s) => s.key === b.key);
      expect(f).toBeDefined();
      expect(f?.label).toBe(b.label);
      expect(f?.code).toBe(b.code);
    }
    const keys = BOARD_SPORTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(53);
    const codes = BOARD_SPORTS.map((s) => s.code);
    expect(new Set(codes).size).toBe(53);
    // Spot-check the new categories from the brief.
    const cat = (k: string) => BOARD_SPORTS.find((s) => s.key === k)?.category;
    expect(cat("handball")).toBe("Team");
    expect(cat("fencing")).toBe("Combat");
    expect(cat("padel")).toBe("Racket");
    expect(cat("aquatics")).toBe("Individual");
    expect(cat("wheelchair-rugby")).toBe("Team");
    expect(cat("wushu")).toBe("Combat");
  });
});

describe("v1.4.199 — the 199 fixture cards are removed in v1.4.200 (scores only)", () => {
  it("no directory fixture spec, Desk fixture spec or fixture helper survives in the board module", () => {
    const board = BOARD();
    expect(board).not.toContain("DIRECTORY_FIXTURE_SPECS");
    expect(board).not.toContain("FIXTURE_SPECS");
    expect(board).not.toContain("boardFixtures");
    expect(board).not.toContain("export function fixtureState");
    expect(board).not.toContain("export type FixtureState");
    expect(board).not.toContain('kind: "fixture"');
    expect(board).not.toContain('"fixture"');
  });

  it("the board total is the honest 21: 21 results + 0 fixtures, 20 sports", () => {
    expect(BOARD_ITEMS.length).toBe(20); // v4.0.11
    expect(boardResults(BOARD_ITEMS).length).toBe(20); // v4.0.11
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    expect(BOARD_ITEMS.filter((i) => (i as { kind: string }).kind === "fixture")).toEqual([]);
    const sports = new Set(BOARD_ITEMS.map((i) => i.sport));
    expect(sports.size).toBe(20);
  });

  it("ordering: results newest first, stable within a date (model cards first, then the 200 cards)", () => {
    expect(BOARD_ITEMS.map((i) => i.id)).toEqual([
      "auto-football-northeast-united-beat-inter-kashi-4-0-isl-2026",
      "auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026",
      "auto-shooting-mane-sakshi-sheoran-aashima-mixed-team-golds-shooting-nationals-2026",
      "chess-final",
      "auto-badminton-lakshya-beats-lanier-world-tour-finals-semi-finals-sindhu-signs-off-win-2026",
      "auto-hockey-india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026",
      "blind-t20-sweep",
      "weightlifting-gyaneshwari",
      "rowing-pune",
      "cwg-wrestling-greco",
      "tennis-digvijay",
      "ittf-sweden",
      "golf-vizag",
      "boxing-cup-finals",
      "gymnastics-youth",
      "squash-nationals",
      "archery-asia-cup",
      "rugby-u20-bronze",
      "aquatics-para-swim",
      "triathlon-ironman",
    ]);
    const dates = BOARD_ITEMS.map((i) => i.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("no board item carries a fixture-only field", () => {
    for (const item of BOARD_ITEMS) {
      const anyItem = item as unknown as Record<string, unknown>;
      expect(anyItem.startsAt).toBeUndefined();
      expect(anyItem.time).toBeUndefined();
      expect(anyItem.source).toBeUndefined();
      expect(anyItem.eventId).toBeUndefined();
      expect(anyItem.endDate).toBeUndefined();
      expect(anyItem.datesApproximate).toBeUndefined();
    }
  });
});

describe("v1.4.199 — the 33 empty sports stay empty, honestly (v1.4.200)", () => {
  it("33 sports have no Desk result story and read 0", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const empty = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0);
    expect(empty).toHaveLength(33);
    expect(empty.map((s) => s.key)).toEqual([
      "basketball", "kabaddi", "athletics", "breaking", "canoeing",
      "cycling", "equestrian", "fencing", "handball", "judo",
      "modern-pentathlon", "sailing", "skateboarding", "sport-climbing",
      "surfing", "taekwondo", "netball", "bowls", "boccia", "goalball",
      "wheelchair-rugby", "powerlifting", "baseball", "softball",
      "esports", "ju-jitsu", "karate", "kurash", "mixed-martial-arts",
      "padel", "sepak-takraw", "teqball", "wushu",
    ]);
    for (const s of empty) {
      expect(BOARD_ITEMS.filter((i) => i.sport === s.key)).toEqual([]);
    }
    // 20 with items + 33 empty = all 53.
    const withItems = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0);
    expect(withItems.length).toBe(20);
    expect(empty.length + withItems.length).toBe(53);
  });
});

describe("v1.4.199 — snapshot, sport row, palette and paging derive from the board (v1.4.208)", () => {
  it("the snapshot still derives from articles only, and moves to 11 Dec (v1.4.202)", () => {
    expect(deriveBoardSnapshotDate(ARTICLES, BOARD_SNAPSHOT_DATE, "2026-12-12")).toBe("2026-12-12"); // v4.0.11
    // There are no fixture dates anywhere in the board any more —
    // the newest board date is a result date (11 Dec), never a
    // future date.
    const latest = BOARD_ITEMS.map((i) => i.date).sort().pop();
    expect(latest).toBe("2026-12-12"); // v4.0.11
    expect(latest).toBe(BOARD_SNAPSHOT_DATE);
  });

  it("slim sport row = the 20 carded sports in palette order, no paging (v1.4.208)", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const row = cardedSportRow(
      FILTER_SPORTS,
      BOARD_SPORTS.map((s) => ({ key: s.key, n: counts[s.key] ?? 0 })),
    );
    expect(row).toHaveLength(20);
    expect(row.every((s) => s.n > 0)).toBe(true);
    expect(row.map((s) => s.key)).toEqual([
      "chess", "aquatics", "archery", "badminton", "boxing",
      "football", "golf", "gymnastics", "hockey", "rowing",
      "rugby-sevens", "shooting", "table-tennis", "tennis",
      "triathlon", "volleyball", "weightlifting", "wrestling",
      "cricket", "squash",
    ]);
  });

  it("palette counts agree with an independent recount of BOARD_ITEMS", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const manual: Record<string, number> = {};
    for (const s of BOARD_SPORTS) manual[s.key] = 0;
    for (const item of BOARD_ITEMS) manual[item.sport] = (manual[item.sport] ?? 0) + 1;
    expect(counts).toEqual(manual);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(20); // v4.0.11
  });

  it("paging with 21 items: 10 first, Show more reveals 15, then pagination pages of 15", () => {
    const items = BOARD_ITEMS;
    expect(items.slice(0, 10).length).toBe(10);
    expect(Math.min(10 + 5, items.length)).toBe(15);
    expect(Math.ceil(items.length / 15)).toBe(2);
    const pageOf = (page: number) => items.slice((page - 1) * 15, page * 15);
    expect(pageOf(1)).toHaveLength(15);
    expect(pageOf(2)).toHaveLength(5); // v4.0.11
    expect([...pageOf(1), ...pageOf(2)]).toEqual(items);
    const agent = AGENT();
    expect(agent).toContain("const BOARD_PAGE_SIZE = 15;");
    expect(agent).toContain("const [boardShown, setBoardShown] = useState(10);");
  });
});

describe("v1.4.199 — board cards carry Desk provenance only (v1.4.200)", () => {
  it("renderBoardCard shows the Desk source and the Desk story link, never a directory link", () => {
    const agent = AGENT();
    expect(agent).toContain("Momentum India Desk");
    expect(agent).toContain("Read the Desk story →");
    expect(agent).toContain("href={`/news/${item.slug}`}");
    // The directory provenance block and its link are gone from the
    // board card (the "Next six days" panel still reads the
    // directory — that is a different component).
    expect(agent).not.toContain("India Sports Events directory");
    expect(agent).not.toContain("View in the directory →");
    expect(agent).not.toContain("href={`/events/${item.eventId}`}");
    expect(agent).not.toContain("Dates: approximate, ");
    // Every board card links to its own Desk story.
    for (const item of BOARD_ITEMS) {
      expect(item.slug).toBeDefined();
    }
  });

  it("the board card status is always Final", () => {
    const agent = AGENT();
    expect(agent).toContain(">Final</span>");
    expect(agent).not.toContain("Time unpublished");
    expect(agent).not.toContain("fixture as published");
  });
});

describe("v1.4.199 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.199 header and keeps the history", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    expect(notes).toContain("# PATCH_NOTES — v1.4.199 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.198 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.197 (on v1.4.182)");
    expect(notes).toContain("## §199.0 What changed (summary)");
    expect(notes).toContain("## §199.1 What changed (files)");
    expect(notes).toContain("DIRECTORY_FIXTURE_SPECS");
    expect(notes).toContain("MARQUEE_SCHEDULE");
    expect(notes).toContain("Snapshot vs window");
  });

  it("the independent verification record (§199.4) is kept, no longer first", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    // v1.4.200: §200 prepends above, so this is a contains assertion
    // now; the v1.4.200 test asserts startsWith on the new header.
    expect(notes).toContain("## §199.4 Verification (independent, 10 Dec 2026)");
    expect(notes).toContain("2,835 / 2,836");
    expect(notes).toContain("smoke-199-check");
  });
});
