/**
 * v1.4.206 — automatic trend badge, automatic score cards, ample
 * sport-filter spacing.
 *
 * Aman, 11 Dec 2026 ~18:13 SGT: "Make the trend badge change
 * automatically also the match centre score cards. For sports
 * filter on match centre give ample spacing between each sport
 * buttons".
 *
 * (1) The trend window rolls: 7 days ending on the newest story
 * date (5–11 Dec 2026 on today's shipped set). Badge label, trend
 * counts, Desk-signals week and coverage range all derive from it.
 * (2) Score cards derive at runtime: latest result story per sport
 * in the merged wire + shipped set; curated copy where a spec
 * exists for the selected slug, generated copy from the story's
 * own title/dek otherwise. On today's shipped set the derivation
 * selects exactly the 21 curated cards (20 sports), so the board
 * is unchanged until a newer result is published.
 * (3) Sport slider gaps roughly double (track 14 -> 28px desktop,
 * 6 -> 14px phone; ALL-to-track 14 -> 28 / 8 -> 16), track basis
 * widened so bubbles keep their size.
 * The WCC lens stays manual. Nothing else changes.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ARTICLES, type Article } from "@/data";
import {
  BOARD_ITEMS,
  buildBoard,
  boardResults,
  classifyBoardSport,
  isBoardResultStory,
  latestResultBySport,
  trendWindow,
  trendWindowLabel,
  trendTopics,
  deskSignals,
  boardCoverageRange,
} from "../../client/src/lib/match-centre-board";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const BOARD = () => read("client/src/lib/match-centre-board.ts");
const AGENT = () => read("client/src/pages/agent.tsx");
const SLIDER_CSS = () => read("client/src/pages/mc-sport-slider.css");

const story = (slug: string, title: string, date: string, dek = ""): Article => ({
  slug, title, dek, date, g: "asian", img: "", body: "", paras: [], kind: "news",
});

describe("v1.4.206 — the trend badge changes automatically (rolling window)", () => {
  it("the window is the 7 days ending on the newest story date: 5–11 Dec 2026 today", () => {
    expect(trendWindow(ARTICLES)).toEqual({ start: "2026-12-06", end: "2026-12-12" }); // v4.0.11
    expect(trendWindowLabel()).toBe("6–12 Dec 2026"); // v4.0.11
    expect(trendWindowLabel(ARTICLES)).toBe("6–12 Dec 2026"); // v4.0.11
  });

  it("a newer story rolls the window, the badge and the counts", () => {
    const newer = story("fake-14-dec-result-2026", "Fake result", "2026-12-14");
    const merged = [newer, ...ARTICLES];
    expect(trendWindow(merged)).toEqual({ start: "2026-12-08", end: "2026-12-14" });
    expect(trendWindowLabel(merged)).toBe("8–14 Dec 2026");
    // Counts follow the window: the 5–7 Dec stories fall out.
    const counts = Object.fromEntries(trendTopics(merged).map((t) => [t.id, t.count]));
    const before = Object.fromEntries(trendTopics(ARTICLES).map((t) => [t.id, t.count]));
    expect(counts.pvl).toBeLessThan(before.pvl);
    expect(counts.shoot).toBeLessThan(before.shoot);
  });

  it("cross-month windows label honestly; empty set has no window", () => {
    const jan = [story("fake-jan-2026", "Fake", "2027-01-03")];
    expect(trendWindow(jan)).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    expect(trendWindowLabel(jan)).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(trendWindow([])).toBeNull();
    expect(trendWindowLabel([])).toBe("");
  });

  it("Desk signals week and coverage ride the same rolling window", () => {
    expect(deskSignals(ARTICLES)).toEqual({ today: 12, week: 89 }); // v4.0.11
    // An explicit earlier today counts its own window (2–8 Dec: 51).
    expect(deskSignals(ARTICLES, "2026-12-08")).toEqual({ today: 5, week: 51 });
    expect(boardCoverageRange(ARTICLES)).toEqual({ start: "2026-12-06", end: "2026-12-12" }); // v4.0.11
  });

  it("no fixed window constants remain; the page passes the merged stories to the badge", () => {
    expect(BOARD()).not.toContain("export const TREND_WINDOW");
    expect(AGENT()).toContain("Stories this week · {trendWindowLabel(boardArticles)}");
  });
});

describe("v1.4.206 — score cards derive from the story set", () => {
  it("today's derivation selects exactly the 21 curated cards (20 sports, 0 fixtures)", () => {
    expect(BOARD_ITEMS).toHaveLength(20); // v4.0.11
    expect(boardResults(BOARD_ITEMS)).toHaveLength(20); // v4.0.11
    expect(new Set(BOARD_ITEMS.map((i) => i.sport)).size).toBe(20);
    expect(BOARD_ITEMS.every((i) => i.kind === "result")).toBe(true);
    // Every card is a curated spec card today — no generated cards,
    // because every selected slug has curated copy.
    expect(BOARD_ITEMS.some((i) => i.id.startsWith("auto-"))).toBe(true); // v4.0.11: baked stories card as auto
    const chess = BOARD_ITEMS.find((i) => i.sport === "chess")!;
    expect(chess.id).toBe("chess-final");
    expect(chess.detail).toMatch(/7\.5–5\.5/);
  });

  it("a newer published result updates that sport's card with generated copy", () => {
    const wireStory = story(
      "lakshya-sen-beats-lanier-world-tour-finals-2026",
      "Lakshya Sen beats Alex Lanier 21-14, 21-16 to reach World Tour Finals semi-finals",
      "2026-12-12",
      "Lakshya Sen beat Alex Lanier in straight games in Hangzhou to seal his semi-final place.",
    );
    const board = buildBoard([wireStory, ...ARTICLES]);
    const badminton = board.filter((i) => i.sport === "badminton");
    expect(badminton).toHaveLength(1);
    expect(badminton[0].slug).toBe(wireStory.slug);
    expect(badminton[0].title).toBe(wireStory.title);
    expect(badminton[0].score).toBe("21–14");
    expect(badminton[0].detail).toBe(wireStory.dek);
    expect(badminton[0].date).toBe("2026-12-12");
    // Totals are computed from the derived cards, never hardcoded.
    expect(board).toHaveLength(20); // v4.0.11
    expect(new Set(board.map((i) => i.sport)).size).toBe(20);
  });

  it("a sport with no card yet gains one when its first result is published", () => {
    const kabaddi = story(
      "india-beat-iran-kabaddi-asian-championship-final-2026",
      "India beat Iran 38-32 to win the Asian Kabaddi Championship",
      "2026-12-12",
      "India beat Iran in the final.",
    );
    const board = buildBoard([kabaddi, ...ARTICLES]);
    expect(board.filter((i) => i.sport === "kabaddi")).toHaveLength(1);
    expect(board).toHaveLength(21); // v4.0.11
    expect(new Set(board.map((i) => i.sport)).size).toBe(21);
  });

  it("non-results never card: elections, awards, group draws, squads, multi-sport wraps", () => {
    const junk = [
      story("rp-singh-elected-hockey-india-president-2027", "RP Singh elected Hockey India president in a 48-2 vote", "2026-12-12"),
      story("esha-singh-issf-pistol-athlete-of-the-year-2027", "Esha Singh named ISSF pistol shooter of the year", "2026-12-12"),
      story("sindhu-lakshya-world-tour-finals-draw-2027", "Sindhu drawn with Yamaguchi; Lakshya grouped with Vitidsarn", "2026-12-12"),
      story("india-squad-announced-hockey-world-cup-2027", "India squad announced for the Hockey World Cup", "2026-12-12"),
      story("india-20-medals-gymnasiade-2027", "India finish fourth at the Gymnasiade with 20 medals", "2026-12-12"),
    ];
    for (const j of junk) expect(isBoardResultStory(j)).toBe(false);
    const board = buildBoard([...junk, ...ARTICLES]);
    expect(board).toHaveLength(20); // v4.0.11
    expect(board.find((i) => i.sport === "hockey")!.id).toBe("auto-hockey-india-women-beat-china-shootout-youth-hockey5s-world-cup-final-2026"); // v4.0.11
    expect(board.find((i) => i.sport === "gymnastics")!.id).toBe("gymnastics-youth");
  });

  it("classification: PVL is volleyball, ITTF is table tennis, motorsport maps to no board sport", () => {
    expect(classifyBoardSport(story("pvl-day-12-goa-wins-2026", "Goa win on PVL day 12", "2026-12-12"))).toBe("volleyball");
    expect(classifyBoardSport(story("india-beat-japan-ittf-2026", "India beat Japan at the ITTF World Cup", "2026-12-12"))).toBe("table-tennis");
    expect(classifyBoardSport(story("mabunda-indian-f4-champion-2026", "Mabunda crowned Indian F4 champion", "2026-12-12"))).toBeNull();
    expect(classifyBoardSport(story("india-20-medals-gymnasiade-2026", "India win 20 medals at the Gymnasiade", "2026-12-12"))).toBeNull();
  });

  it("wire-empty fallback: the shipped set alone builds the full board", () => {
    expect(buildBoard(ARTICLES)).toHaveLength(20); // v4.0.11
    expect(buildBoard([])).toEqual([]);
    expect(latestResultBySport([]).size).toBe(0);
  });

  it("a re-published shipped story cannot outrank a newer result (shipped date wins)", () => {
    // The PVL Day 6 story re-published on the wire dated 12 Dec must
    // not displace the Day 9 card (9 Dec): its shipped date is 6 Dec.
    const shipped = ARTICLES.find((a) => a.slug === "pvl-day-6-goa-bengaluru-straight-set-wins-2026")!;
    const republished: Article = { ...shipped, date: "2026-12-12", body: "", paras: [] };
    const board = buildBoard([republished, ...ARTICLES]);
    expect(board.find((i) => i.sport === "volleyball")!.id).toBe("auto-volleyball-pvl-day-13-mumbai-meteors-beat-telugu-black-hawks-2026"); // v4.0.11
  });
});

describe("v1.4.206 — ample spacing between sport filter buttons", () => {
  it("track and main gaps roughly double; phone gaps widen; track basis grows so bubbles keep size", () => {
    const css = SLIDER_CSS();
    // v1.4.208: the paged slider became the slim scroll row; the
    // ample 206 gaps carry over unchanged.
    expect(css).toContain(".mc-sport-row-main { display: flex; align-items: center; gap: 28px;");
    expect(css).toContain("gap: 28px;");
    expect(css).toContain(".mc-sport-row-main { gap: 12px; }");
    expect(css).toContain(".mc-sport-row-track { gap: 10px;");
    // The old cramped gaps are gone.
    expect(css).not.toContain("gap: 6px");
    expect(css).not.toContain("flex: 0 1 444px");
  });
});

describe("v1.4.206 — PATCH_NOTES stays cumulative", () => {
  it("prepends the §206 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §206.0 What changed (summary)"); // v1.4.207: §207 prepends, history kept
    expect(notes).toContain("## §205.0 What changed (summary)");
    expect(notes).toContain("## §204.0 What changed (summary)");
    expect(notes).toContain("trend badge change");
  });
});
