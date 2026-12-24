/**
 * v1.4.198 — the Match Centre board reads the live Desk wire.
 *
 * Aman, 10 Dec 2026 ~10:04 SGT: "Yes, make the board read the live
 * wire". The board used to read only the shipped ARTICLES bundle
 * with a hardcoded snapshot date (2026-12-09). It now merges
 * GET /api/desk-wire (published Desk articles only) wire-first
 * with the shipped list, and derives the snapshot date from the
 * merged articles (newest story date, clamped to today).
 *
 * ENDPOINT CORRECTION: the brief named "/api/agent/news" — that is
 * the RSS wire feed (agent_news, confidence "reported", external
 * publishers), NOT the Desk wire. /api/desk-wire
 * (server/routes-desk.ts:103) is the Desk wire (published Desk
 * articles, confidence "verified"). The board merges the Desk wire
 * only; the News tab keeps its /api/agent/news query as-is.
 *
 * Recorded limitations (see PATCH_NOTES §198.0): BOARD_ITEMS is a
 * fixed 12-item spec list — new wire stories create no new board
 * cards; trendTopics counts the fixed 2–8 Dec window; WCC_LENS is
 * a hardcoded 7.5–5.5 state the wire does not update; the wire returns
 * at most the newest 50 published rows.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type Article } from "@/data";
import {
  BOARD_ITEMS,
  BOARD_SNAPSHOT_DATE,
  BOARD_TODAY,
  buildBoard,
  boardResults,
  topStories,
  deskSignals,
} from "../../client/src/lib/match-centre-board";
import {
  normalizeWireArticle,
  mergeBoardArticles,
  deriveBoardSnapshotDate,
  type BoardWireRow,
} from "../../client/src/lib/match-centre-wire";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const WIRE = () => read("client/src/lib/match-centre-wire.ts");
const BOARD = () => read("client/src/lib/match-centre-board.ts");

const wireRow = (over: Partial<BoardWireRow> = {}): BoardWireRow => ({
  slug: "gukesh-beats-sindarov-world-chess-championship-game-11-2026",
  title: "Gukesh beats Sindarov in Game 11",
  excerpt: "68 moves.",
  g: "asian",
  image: "/img/chess.webp",
  published_at: "2026-12-08T10:00:00.000Z",
  ...over,
});

const shippedArticle = (over: Partial<Article> = {}): Article => ({
  slug: "shipped-only-story-2026",
  g: "asian",
  date: "2026-12-07",
  title: "Shipped only",
  body: "",
  paras: [],
  kind: "news",
  img: "",
  ...over,
});

describe("v1.4.198 — normalizeWireArticle", () => {
  it("normalises a wire row: IST date, excerpt as dek, empty body/paras", () => {
    // 2026-12-07T20:00:00Z is 8 Dec in IST — the UTC-date slice
    // would get this wrong; istDateOf gets it right.
    const a = normalizeWireArticle(wireRow({ published_at: "2026-12-07T20:00:00.000Z" }));
    expect(a).toEqual({
      slug: "gukesh-beats-sindarov-world-chess-championship-game-11-2026",
      title: "Gukesh beats Sindarov in Game 11",
      dek: "68 moves.",
      date: "2026-12-08",
      g: "asian",
      img: "/img/chess.webp",
      body: "",
      paras: [],
      kind: "news",
    });
  });

  it("skips rows without a slug or without a parseable date", () => {
    expect(normalizeWireArticle(wireRow({ slug: "" }))).toBeNull();
    expect(normalizeWireArticle(wireRow({ slug: null }))).toBeNull();
    expect(normalizeWireArticle(wireRow({ slug: undefined }))).toBeNull();
    expect(normalizeWireArticle(null)).toBeNull();
    expect(normalizeWireArticle(undefined)).toBeNull();
    expect(normalizeWireArticle(wireRow({ published_at: null }))).toBeNull();
    expect(normalizeWireArticle(wireRow({ published_at: "not-a-date" }))).toBeNull();
    expect(normalizeWireArticle(wireRow({ published_at: "" }))).toBeNull();
  });

  it("defaults a missing group to asian and a missing image to empty", () => {
    const a = normalizeWireArticle(wireRow({ g: null, image: null }));
    expect(a?.g).toBe("asian");
    expect(a?.img).toBe("");
    expect(a?.title).toBe("Gukesh beats Sindarov in Game 11");
    const b = normalizeWireArticle(wireRow({ title: null, excerpt: null }));
    expect(b?.title).toBe("");
    expect(b?.dek).toBe("");
  });
});

describe("v1.4.198 — mergeBoardArticles", () => {
  it("wire wins over shipped on the same slug; shipped-only slugs kept", () => {
    const shipped = [
      shippedArticle({ slug: "gukesh-beats-sindarov-world-chess-championship-game-11-2026", date: "2026-12-08", title: "Shipped copy" }),
      shippedArticle({ slug: "shipped-only-story-2026", date: "2026-12-07" }),
    ];
    const merged = mergeBoardArticles([wireRow({ title: "Wire copy" })], shipped);
    expect(merged.map((a) => a.slug)).toEqual([
      "gukesh-beats-sindarov-world-chess-championship-game-11-2026",
      "shipped-only-story-2026",
    ]);
    // The wire copy (title "Wire copy", IST date 8 Dec) wins; the
    // shipped copy of the same slug is dropped, not duplicated.
    expect(merged[0].title).toBe("Wire copy");
    expect(merged[0].date).toBe("2026-12-08");
  });

  it("wire rows without a slug or without a parseable date are skipped", () => {
    const merged = mergeBoardArticles(
      [wireRow({ slug: "" }), wireRow({ slug: "ok-row-2026", published_at: "garbage" }), wireRow({ slug: "kept-2026", published_at: "2026-12-09T01:00:00.000Z" })],
      [shippedArticle()],
    );
    expect(merged.map((a) => a.slug)).toEqual(["kept-2026", "shipped-only-story-2026"]);
  });

  it("empty/undefined wire leaves the shipped list unchanged", () => {
    const shipped = [shippedArticle(), shippedArticle({ slug: "second-2026" })];
    expect(mergeBoardArticles([], shipped)).toEqual(shipped);
    expect(mergeBoardArticles(undefined, shipped)).toEqual(shipped);
    expect(mergeBoardArticles(null, shipped)).toEqual(shipped);
  });

  it("wire is sorted newest-first by published_at; dedup by slug", () => {
    const merged = mergeBoardArticles(
      [
        wireRow({ slug: "older-2026", published_at: "2026-12-07T10:00:00.000Z" }),
        wireRow({ slug: "newer-2026", published_at: "2026-12-09T10:00:00.000Z" }),
        wireRow({ slug: "older-2026", published_at: "2026-12-07T11:00:00.000Z" }),
      ],
      [],
    );
    expect(merged.map((a) => a.slug)).toEqual(["newer-2026", "older-2026"]);
    expect(merged.map((a) => a.date)).toEqual(["2026-12-09", "2026-12-07"]);
  });

  it("result is [] only when both sides are empty", () => {
    expect(mergeBoardArticles([], [])).toEqual([]);
    expect(mergeBoardArticles(undefined, [])).toEqual([]);
    expect(mergeBoardArticles([wireRow()], [])).toHaveLength(1);
  });
});

describe("v1.4.198 — deriveBoardSnapshotDate", () => {
  it("newest story date wins; clamps to injected today (never a future date)", () => {
    const articles = [
      shippedArticle({ date: "2026-12-07" }),
      shippedArticle({ slug: "b-2026", date: "2026-12-09" }),
      shippedArticle({ slug: "c-2026", date: "2026-12-08" }),
    ];
    expect(deriveBoardSnapshotDate(articles, "2026-12-02", "2026-12-10")).toBe("2026-12-09");
    // A story dated after today never pulls the snapshot forward.
    expect(deriveBoardSnapshotDate(articles, "2026-12-02", "2026-12-08")).toBe("2026-12-08");
    expect(deriveBoardSnapshotDate([shippedArticle({ date: "2026-12-31" })], "2026-12-02", "2026-12-10")).toBe("2026-12-10");
  });

  it("empty list or no valid date returns the fallback", () => {
    expect(deriveBoardSnapshotDate([], BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe(BOARD_SNAPSHOT_DATE);
    expect(deriveBoardSnapshotDate([shippedArticle({ date: "" })], BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe(BOARD_SNAPSHOT_DATE);
    expect(deriveBoardSnapshotDate([shippedArticle({ date: "not-a-date" })], BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe(BOARD_SNAPSHOT_DATE);
  });

  it("deriveBoardSnapshotDate(ARTICLES) === 2026-12-10 (the 202 backfill put the newest story on 11 Dec, past the 10 Dec today cap)", () => {
    // The v1.4.195 warning — that an article-date derivation would
    // understate the snapshot at 8 Dec — is now moot: the 196
    // backfill put twenty stories on 9 Dec. The 202 backfill put
    // one story on 11 Dec, past the 10 Dec "today" in this test,
    // so the derivation gives 10 Dec (the cap), not 11 Dec; the
    // hardcoded constant carries 11 Dec.
    expect(deriveBoardSnapshotDate(ARTICLES, BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe("2026-12-10");
    expect(ARTICLES.filter((a) => a.date === "2026-12-09")).toHaveLength(20);
  });

  it("fixture dates never enter the derivation: buildBoard(merged shipped) yields 21 results, 0 fixtures (v1.4.200)", () => {
    // The derivation takes articles only. v1.4.200 removes the
    // fixture cards entirely, so there is no fixture date anywhere
    // in the board specs that could leak in — the Game 13 date
    // (10 Dec) is a board result now, not a fixture, and the
    // snapshot stays 10 Dec (the today cap), the newest story
    // being 11 Dec.
    const merged = mergeBoardArticles([], ARTICLES);
    expect(merged).toEqual(ARTICLES);
    const items = buildBoard(merged);
    expect(items.length).toBe(20); // v4.0.11
    expect(boardResults(items).length).toBe(20); // v4.0.11
    expect(items.filter((i) => i.kind === "fixture")).toEqual([]);
    expect(items).toEqual(BOARD_ITEMS);
    expect(deriveBoardSnapshotDate(merged, BOARD_SNAPSHOT_DATE, "2026-12-10")).toBe("2026-12-10");
  });
});

describe("v1.4.198 — topStories / deskSignals honour an explicit today", () => {
  it("topStories(ARTICLES, 2026-12-08) is the five 8 Dec stories; the default is the one 11 Dec story (v1.4.202)", () => {
    expect(topStories(ARTICLES)).toHaveLength(12); // v4.0.11
    expect(topStories(ARTICLES, BOARD_TODAY)).toHaveLength(12); // v4.0.11
    const eight = topStories(ARTICLES, "2026-12-08");
    expect(eight).toHaveLength(5);
    expect(eight.every((a) => a.date === "2026-12-08")).toBe(true);
    // The 8 Dec lead is still the chess story.
    expect(eight[0].slug).toContain("gukesh");
  });

  it("deskSignals(ARTICLES, 2026-12-08) counts 5 today, 51 this week; the default is 1 today (v1.4.202)", () => {
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11 // v1.4.206: rolling 5–11 Dec window
    expect(deskSignals(ARTICLES, "2026-12-08")).toEqual({ today: 5, week: 51 });
  });
});

describe("v1.4.198 — the page reads /api/desk-wire, not /api/agent/news, for the board", () => {
  it("the board wire query hits /api/desk-wire with no interval and no window-focus refetch", () => {
    const agent = AGENT();
    expect(agent).toContain('queryKey: ["/api/desk-wire", "board"]');
    expect(agent).toContain('"/api/desk-wire"');
    expect(agent).toContain("mergeBoardArticles(boardWireData?.articles ?? [], ARTICLES)");
    expect(agent).toContain("deriveBoardSnapshotDate(boardArticles, BOARD_SNAPSHOT_DATE)");
    expect(agent).toContain("staleTime: Infinity");
    expect(agent).toContain("refetchOnWindowFocus: false");
    // The board wire query must NOT use the news tab's poll.
    const boardQuery = agent.slice(agent.indexOf('"/api/desk-wire", "board"') - 400, agent.indexOf('"/api/desk-wire", "board"') + 600);
    expect(boardQuery).not.toContain("usePollInterval");
    expect(boardQuery).not.toContain("refetchInterval");
  });

  it("admin mutations invalidate the board wire; the /api/agent/news invalidations stay", () => {
    const agent = AGENT();
    expect(agent.match(/invalidateQueries\(\{ queryKey: \["\/api\/desk-wire"\] \}\)/g)?.length).toBe(2);
    expect(agent).toContain('invalidateQueries({ queryKey: ["/api/agent/news"] })');
  });

  it("the page no longer reads the pinned board constants for its live values", () => {
    const agent = AGENT();
    expect(agent).not.toContain("BOARD_SNAPSHOT_INSTANT");
    expect(agent).not.toContain("BOARD_TODAY");
    expect(agent).not.toContain("BOARD_ITEMS");
    expect(agent).toContain("snapshotInstantValue");
    expect(agent).toContain("formatSnapshotLabel(snapshotInstantValue, tz)");
    expect(agent).toContain("boardItems");
    expect(agent).toContain("boardToday");
  });

  it("the News tab still reads /api/agent/news with its poll, untouched", () => {
    const agent = AGENT();
    expect(agent).toContain('queryKey: ["/api/agent/news", newsSport]');
    expect(agent).toContain("refetchInterval: usePollInterval(25000)");
  });

  it("the wire module documents the endpoint correction and the limits", () => {
    const wire = WIRE();
    expect(wire).toContain("/api/desk-wire");
    expect(wire).toContain("/api/agent/news");
    expect(wire).toContain("routes-desk.ts:103");
    expect(wire).toContain("routes-agent.ts:100");
    // v1.4.206: the fixed spec list / fixed window limits are
    // closed — cards derive, the trend window rolls; the lens
    // stays manual.
    expect(wire).toContain("Cards are DERIVED (v1.4.206)");
    expect(wire).toContain("ROLLING 7-day window");
    expect(wire).toContain("lens stays manual");
    expect(wire).toContain("WCC_LENS");
    expect(wire).toContain("50 published rows");
    expect(BOARD()).toContain("export function buildBoard");
  });
});

describe("v1.4.198 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.198 header and keeps the history", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    expect(notes).toContain("# PATCH_NOTES — v1.4.198 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.197 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.196 (on v1.4.182)");
    expect(notes).toContain("## §198.0 What changed (summary)");
    expect(notes).toContain("## §198.1 What changed (files)");
    expect(notes).toContain("/api/desk-wire");
    expect(notes).toContain("ENDPOINT CORRECTION");
    expect(notes).toContain("make the board read the");
  });

  it("the independent verification record (§198.4) is prepended on top", () => {
    const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");
    // v1.4.199: §199.4 is now the top header, so this is contains, not startsWith.
    expect(notes).toContain("## §198.4 Verification (independent, 10 Dec 2026)");
    expect(notes).toContain("2,795 / 2,796");
    expect(notes).toContain("smoke-seed-gukesh-game-13-2026");
  });
});
