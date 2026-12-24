/**
 * v1.4.196 — sport-field slider + trend-web label de-collision;
 * v1.4.208 — slim sport filter.
 *
 * The 196 slider paged all 53 BOARD_SPORTS 5 at a time (11 pages).
 * Aman felt it redundant next to the trend filter and a ~21-card
 * board and chose slimming over removal (11 Dec 2026): the filter
 * is now one scrollable row — ALL first, then only the sports with
 * a derived board card, in palette order. The paging pins below
 * flip to the slim behaviour at the same strength; the real-data
 * 20/33 split and the trend-web collision pins are unchanged.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  BOARD_ITEMS,
  BOARD_SPORTS,
  FILTER_SPORTS,
  boardCountsBySport,
  trendTopics,
} from "../../client/src/lib/match-centre-board";
import {
  cardedSportRow,
  trendWebNodes,
  trendLabelBoxes,
  resolveTrendLabelOffsets,
  TREND_LABEL_MIN_GAP_PX,
} from "../../client/src/lib/mc-sport-slider";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AGENT = () => read("client/src/pages/agent.tsx");
const SLIDER_CSS = () => read("client/src/pages/mc-sport-slider.css");

describe("v1.4.208 — slim sport row selection (was 196 slider paging)", () => {
  it("keeps only carded sports, in palette order, dropping zero-count sports", () => {
    const palette = ["chess", "aquatics", "archery", "badminton", "boxing", "football"]
      .map((key) => ({ key }));
    const sports = [
      { key: "football", n: 1 },
      { key: "chess", n: 2 },
      { key: "archery", n: 0 },
      { key: "badminton", n: 1 },
      { key: "boxing", n: 0 },
      // aquatics missing from the counts entirely — omitted, not invented.
    ];
    const row = cardedSportRow(palette, sports);
    expect(row.map((s) => s.key)).toEqual(["chess", "badminton", "football"]);
    expect(row.every((s) => s.n > 0)).toBe(true);
  });

  it("a newly carded sport joins the row with no list edit", () => {
    const palette = FILTER_SPORTS;
    const before = cardedSportRow(palette, BOARD_SPORTS.map((s) => ({ key: s.key, n: s.key === "chess" ? 1 : 0 })));
    expect(before.map((s) => s.key)).toEqual(["chess"]);
    const after = cardedSportRow(palette, BOARD_SPORTS.map((s) => ({ key: s.key, n: s.key === "chess" || s.key === "wushu" ? 1 : 0 })));
    expect(after.map((s) => s.key)).toEqual(["chess", "wushu"]);
  });

  it("no carded sports means an empty row, never zero-count fillers", () => {
    expect(cardedSportRow(FILTER_SPORTS, BOARD_SPORTS.map((s) => ({ key: s.key, n: 0 })))).toEqual([]);
  });
});

describe("v1.4.196 — real board data: 20 with items, 33 without (v1.4.200)", () => {
  it("splits BOARD_SPORTS 20/33 with the empty 33 in BOARD_SPORTS order", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    expect(BOARD_SPORTS).toHaveLength(53);
    const withItems = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) > 0);
    const empty = BOARD_SPORTS.filter((s) => (counts[s.key] ?? 0) === 0);
    expect(withItems).toHaveLength(20);
    expect(withItems.map((s) => s.key)).toEqual([
      "chess", "volleyball", "shooting", "football", "rowing",
      "cricket", "badminton", "table-tennis", "wrestling", "tennis",
      "hockey", "boxing", "aquatics", "archery", "golf", "gymnastics",
      "rugby-sevens", "triathlon", "weightlifting", "squash",
    ]);
    expect(empty.map((s) => s.key)).toEqual([
      "basketball", "kabaddi", "athletics", "breaking", "canoeing",
      "cycling", "equestrian", "fencing", "handball", "judo",
      "modern-pentathlon", "sailing", "skateboarding", "sport-climbing",
      "surfing", "taekwondo", "netball", "bowls", "boccia", "goalball",
      "wheelchair-rugby", "powerlifting", "baseball", "softball",
      "esports", "ju-jitsu", "karate", "kurash", "mixed-martial-arts",
      "padel", "sepak-takraw", "teqball", "wushu",
    ]);
  });

  it("the slim row shows the 20 carded sports in palette order; the 33 empty never render", () => {
    const counts = boardCountsBySport(BOARD_ITEMS);
    const row = cardedSportRow(
      FILTER_SPORTS,
      BOARD_SPORTS.map((s) => ({ key: s.key, n: counts[s.key] ?? 0 })),
    );
    expect(row).toHaveLength(20);
    expect(row.map((s) => s.key)).toEqual([
      "chess", "aquatics", "archery", "badminton", "boxing",
      "football", "golf", "gymnastics", "hockey", "rowing",
      "rugby-sevens", "shooting", "table-tennis", "tennis",
      "triathlon", "volleyball", "weightlifting", "wrestling",
      "cricket", "squash",
    ]);
    expect(row.filter((s) => s.n === 0)).toHaveLength(0);
  });
});

describe("v1.4.208 — the slim row in agent.tsx (was the 196 slider)", () => {
  it("imports the row stylesheet and leaves match-centre.css slider-free", () => {
    expect(AGENT()).toContain('import "./mc-sport-slider.css";');
    expect(read("client/src/pages/match-centre.css")).not.toContain("mc-slider");
    expect(read("client/src/pages/match-centre.css")).not.toContain("mc-galaxy");
  });

  it("keeps ALL first, then the carded row — no paging anywhere", () => {
    const agent = AGENT();
    const field = agent.slice(agent.indexOf('className="mc-sportfield"'), agent.indexOf('id="mc-board"'));
    expect(field).toContain('className="mc-glass mc-sportfield-inner mc-sport-row"');
    expect(field.indexOf('data-key="all"')).toBeLessThan(field.indexOf('className="mc-sport-row-track"'));
    expect(field).toContain("{cardedSports.map((s) => orb(s))}");
    expect(field).not.toContain("sliderPageSports");
    expect(agent).not.toContain("Previous sports");
    expect(agent).not.toContain("Next sports");
    expect(agent).not.toContain("Page {sportPage");
    expect(agent).not.toContain("setSportPage");
    expect(agent).not.toContain("galaxyOpen");
  });

  it("ALL shows the full board; the honest empty state stays for a no-card sport", () => {
    const agent = AGENT();
    expect(agent).toContain('aria-label={`Show all sports, ${boardItems.length} items`}');
    expect(agent).toContain('<span className="mc-orb-name">All sports · {cardedSports.length}</span>');
    expect(agent).toContain("No verified results for ${sportLabel(boardSport)} on the board this week");
    // No dimmed zero-count orb rendering remains in the row.
    expect(agent).not.toContain('s.n === 0 && "empty"');
    expect(agent).not.toContain('" · none yet"');
  });

  it("leaves the 195 mobile trend strip untouched (trend topics, not sports)", () => {
    const agent = AGENT();
    expect(agent).toContain('className="mc-trend-strip"');
    expect(agent).toContain("trends.slice(0, 10).map((t) => (");
  });

  it("the row stylesheet scrolls horizontally with ample gaps and no paging chrome", () => {
    const css = SLIDER_CSS();
    expect(css).toContain(".mc-sport-row-track");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("gap: 28px");
    expect(css).not.toContain(".mc-slider-arrow");
    expect(css).not.toContain(".mc-slider-nav");
    expect(css).not.toContain(".mc-slider-count");
    expect(css).toContain("@media (max-width: 600px)");
  });
});

describe("v1.4.196 — Gukesh/Rowing trend-label collision (v1.4.201: Baroda dropped with the card refresh)", () => {
  const nodes = trendWebNodes(trendTopics());

  it("keeps the orbital geometry (nodes never move)", () => {
    // Nine topics now: the rank-6 slot Baroda held is Rowing's, at
    // the same coordinates.
    expect(nodes.nodes).toHaveLength(9);
    const gukesh = nodes.nodes.find((n) => n.topic.id === "gukesh");
    const row = nodes.nodes.find((n) => n.topic.id === "row");
    expect(gukesh?.rank).toBe(2);
    expect(row?.rank).toBe(6);
    expect(gukesh?.x).toBeCloseTo(-82.3, 0);
    expect(gukesh?.y).toBeCloseTo(47.5, 0);
    expect(row?.x).toBeCloseTo(-160.1, 0);
    expect(row?.y).toBeCloseTo(57.1, 0);
  });

  it("the two labels do overlap before the fix (both left-side, ~10px apart)", () => {
    const boxes = trendLabelBoxes(nodes.nodes);
    const g = boxes.find((b) => b.id === "gukesh")!;
    const b = boxes.find((b) => b.id === "row")!;
    expect(Math.abs(g.y - b.y)).toBeLessThan(TREND_LABEL_MIN_GAP_PX);
    expect(g.x0 < b.x1 && b.x0 < g.x1).toBe(true);
  });

  it("shifts only Rowing down one line and clears every rendered label pair", () => {
    const dy = resolveTrendLabelOffsets(nodes.nodes);
    expect(dy.get("gukesh")).toBeUndefined();
    expect(dy.get("row")).toBe(16);
    const boxes = trendLabelBoxes(nodes.nodes);
    const shifted = boxes.map((b) => ({ ...b, y: b.y + (dy.get(b.id) ?? 0) }));
    for (let i = 0; i < shifted.length; i++) {
      for (let j = i + 1; j < shifted.length; j++) {
        const a = shifted[i];
        const c = shifted[j];
        const overlaps =
          Math.abs(a.y - c.y) < TREND_LABEL_MIN_GAP_PX && a.x0 < c.x1 && c.x0 < a.x1;
        expect(overlaps).toBe(false);
      }
    }
  });

  it("agent.tsx applies the offset to the SVG label", () => {
    expect(AGENT()).toContain("trendLabelDy.get(n.topic.id)");
  });
});
