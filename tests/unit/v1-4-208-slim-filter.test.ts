/**
 * v1.4.208 — slim Match Centre sport filter: sports with cards only.
 *
 * Aman, 11 Dec 2026 ~18:31 SGT: the 53-sport paged slider felt
 * redundant next to the trend filter and a ~21-card board; he chose
 * slimming over removal. The filter is now one horizontally
 * scrollable row — ALL first, then only the sports with a derived
 * board card right now, in palette (FILTER_SPORTS) order. No paging
 * controls, no "Page 1 of 11", no zero-count sports. ALL shows the
 * full board (the 53-sport galaxy overlay it used to open is gone).
 * Filtering, shareable URLs and the follow stars are unchanged; a
 * shared URL naming a sport with no card today keeps the honest
 * empty state instead of breaking.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  FILTER_SPORTS,
  boardCountsBySport,
  parseBoardShare,
  boardShareQuery,
} from "../../client/src/lib/match-centre-board";
import { cardedSportRow } from "../../client/src/lib/mc-sport-slider";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const ROW_CSS = () => read("client/src/pages/mc-sport-slider.css");

const counts = boardCountsBySport(BOARD_ITEMS);
const rowToday = cardedSportRow(
  FILTER_SPORTS,
  BOARD_SPORTS.map((s) => ({ key: s.key, n: counts[s.key] ?? 0 })),
);

describe("v1.4.208 — only carded sports in the row", () => {
  it("today's row is the 20 carded sports in palette order, ALL handled by the caller", () => {
    expect(rowToday).toHaveLength(20);
    expect(rowToday.map((s) => s.key)).toEqual([
      "chess", "aquatics", "archery", "badminton", "boxing",
      "football", "golf", "gymnastics", "hockey", "rowing",
      "rugby-sevens", "shooting", "table-tennis", "tennis",
      "triathlon", "volleyball", "weightlifting", "wrestling",
      "cricket", "squash",
    ]);
    // Palette order, not orb/count order: chess leads the palette,
    // squash is last among today's carded sports.
    expect(rowToday[0].key).toBe("chess");
    expect(rowToday[rowToday.length - 1].key).toBe("squash");
  });

  it("every row sport has at least one derived card; the 33 empty sports are absent", () => {
    expect(rowToday.every((s) => s.n > 0)).toBe(true);
    const empty = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0);
    expect(empty).toHaveLength(33);
    for (const s of empty) {
      expect(rowToday.some((r) => r.key === s.key)).toBe(false);
    }
    // Row counts sum to the whole board — nothing carded is hidden.
    expect(rowToday.reduce((a, s) => a + s.n, 0)).toBe(BOARD_ITEMS.length);
  });

  it("the row derives from live counts: a new carded sport joins, a dropped one leaves", () => {
    const withWushu = cardedSportRow(
      FILTER_SPORTS,
      BOARD_SPORTS.map((s) => ({ key: s.key, n: (counts[s.key] ?? 0) + (s.key === "wushu" ? 1 : 0) })),
    );
    expect(withWushu).toHaveLength(21);
    expect(withWushu[withWushu.length - 1].key).toBe("wushu");
    const withoutChess = cardedSportRow(
      FILTER_SPORTS,
      BOARD_SPORTS.map((s) => ({ key: s.key, n: s.key === "chess" ? 0 : counts[s.key] ?? 0 })),
    );
    expect(withoutChess).toHaveLength(19);
    expect(withoutChess.some((s) => s.key === "chess")).toBe(false);
  });
});

describe("v1.4.208 — row chrome: ALL first, no paging, stars kept", () => {
  it("ALL is first and shows the full board; no paging controls remain", () => {
    const agent = AGENT();
    const field = agent.slice(agent.indexOf('className="mc-sportfield"'), agent.indexOf('id="mc-board"'));
    expect(field.indexOf('data-key="all"')).toBeLessThan(field.indexOf('className="mc-sport-row-track"'));
    expect(field).toContain("{cardedSports.map((s) => orb(s))}");
    expect(field).toContain('aria-label={`Show all sports, ${boardItems.length} items`}');
    expect(field).toContain('<span className="mc-orb-name">All sports · {cardedSports.length}</span>');
    expect(agent).not.toContain("Previous sports");
    expect(agent).not.toContain("Next sports");
    expect(agent).not.toContain("Page {sportPage");
    expect(agent).not.toContain("mc-slider-nav");
    expect(agent).not.toContain("galaxyOpen");
    expect(read("client/src/pages/match-centre.css")).not.toContain("mc-galaxy");
    expect(read("client/src/pages/match-centre.css")).not.toContain("mc-overlay");
  });

  it("filtering behaviour is identical: orb tap filters, re-tap and ALL clear to the full board", () => {
    const agent = AGENT();
    expect(agent).toContain('if (boardSport === s.key) { setBoardSport("all"); return; }');
    expect(agent).toContain("setBoardSport(s.key);");
    expect(agent).toContain('aria-pressed={boardSport === s.key}');
    expect(agent).toContain('aria-pressed={boardSport === "all"}');
    // The board filter itself is untouched.
    expect(agent).toContain('if (boardSport !== "all" && item.sport !== boardSport) return false;');
  });

  it("favourite stars stay on the carded sports; the follow feature is intact", () => {
    const agent = AGENT();
    expect(agent).toContain('className="mc-orb-follow"');
    expect(agent).toContain("data-follow={s.key}");
    expect(agent).toContain("onClick={() => toggleFollow(s.key)}");
    expect(agent).toContain('loadStoredSet("mc-follow")');
    expect(agent).toContain('if (boardTab === "you" && !follow.has(item.sport)) return false;');
  });

  it("ample 206 spacing and >=44px tap targets carry over; the row scrolls", () => {
    const css = ROW_CSS();
    expect(css).toContain(".mc-sport-row-main { display: flex; align-items: center; gap: 28px;");
    expect(css).toContain(".mc-sport-row-track {");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("gap: 28px;");
    expect(css).toContain(".mc-sport-row-track .mc-orb { width: 76px; height: 76px;");
    // Phone: 52px sport bubbles, 48px ALL — both above the 44px floor.
    expect(css).toContain(".mc-sport-row-track .mc-orb { width: 52px; height: 52px; }");
    expect(css).toContain(".mc-sport-row-main > .mc-orb-wrap .mc-orb { width: 48px; height: 48px; }");
    expect(css).toContain(".mc-sport-row-track { gap: 10px;");
    expect(css).not.toContain(".mc-slider-arrow");
    expect(css).not.toContain(".mc-slider-count");
  });
});

describe("v1.4.208 — shareable URLs still work, including a no-card sport", () => {
  it("a carded sport round-trips through the share query", () => {
    const shared = parseBoardShare("?bsport=shooting");
    expect(shared.boardSport).toBe("shooting");
    expect(rowToday.some((s) => s.key === shared.boardSport)).toBe(true);
    expect(boardShareQuery(shared)).toBe("bsport=shooting");
  });

  it("a sport with no card today parses honestly and shows the empty state, never a broken view", () => {
    // boccia is a real palette sport with no derived card today: the
    // shared link keeps the selection (the wire may card it later)
    // and the board renders its honest empty state; ALL recovers.
    const shared = parseBoardShare("?bsport=boccia");
    expect(shared.boardSport).toBe("boccia");
    expect(rowToday.some((s) => s.key === "boccia")).toBe(false);
    expect(BOARD_ITEMS.filter((i) => i.sport === "boccia")).toHaveLength(0);
    expect(AGENT()).toContain(
      "No verified results for ${sportLabel(boardSport)} on the board this week",
    );
    // Unknown values still fall back to all.
    expect(parseBoardShare("?bsport=nope").boardSport).toBe("all");
  });
});

describe("v1.4.208 — PATCH_NOTES stays cumulative", () => {
  it("keeps the §208 header and the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §208.0 What changed (summary)");
    expect(notes).toContain("## §207.0 What changed (summary)");
    expect(notes).toContain("## §206.0 What changed (summary)");
    expect(notes).toContain("slim");
  });
});
