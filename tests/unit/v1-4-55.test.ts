/**
 * v1.4.55 tests — News Desk cards → masonry layout, no cropping.
 *
 * 1. layoutMasonry() (client/src/lib/masonry.ts, pure): greedy
 *    shortest-column placement in DOM order — first row in order,
 *    no overlap inside a column, DOM order preserved within a
 *    column, container height = tallest column.
 * 2. masonryColumnCount(): 1 / 2 / 3 columns at the sm/lg
 *    breakpoints the old grid used.
 * 3. Wiring: the /news Desk grid renders through <MasonryGrid />
 *    (archive grid stays a plain grid — out of scope, see §55);
 *    image frames unchanged (no cropping regression).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  layoutMasonry,
  masonryColumnCount,
  type MasonryPlacement,
} from "../../client/src/lib/masonry";
import { newsCardAspectClass } from "../../client/src/lib/image-fit";

const NEWS_TSX = fs.readFileSync(
  path.join(__dirname, "../../client/src/pages/news.tsx"),
  "utf-8",
);

function placementsByColumn(
  heights: number[],
  placements: MasonryPlacement[],
): Map<number, number[]> {
  const byCol = new Map<number, number[]>();
  placements.forEach((p, i) => {
    const list = byCol.get(p.column) ?? [];
    list.push(i);
    byCol.set(p.column, list);
  });
  return byCol;
}

describe("layoutMasonry", () => {
  it("empty input lays out to height 0 with no placements", () => {
    const { placements, containerHeight } = layoutMasonry([], 3, 24, 395);
    expect(placements).toEqual([]);
    expect(containerHeight).toBe(0);
  });

  it("a single column stacks cards in DOM order", () => {
    const { placements, containerHeight } = layoutMasonry(
      [443, 777, 430],
      1,
      24,
      358,
    );
    expect(placements).toEqual([
      { column: 0, top: 0, left: 0 },
      { column: 0, top: 467, left: 0 },
      { column: 0, top: 1268, left: 0 },
    ]);
    expect(containerHeight).toBe(443 + 24 + 777 + 24 + 430);
  });

  it("the first row is the first N cards, left to right, top 0", () => {
    const { placements } = layoutMasonry([443, 777, 430, 500], 3, 24, 395);
    expect(placements.slice(0, 3)).toEqual([
      { column: 0, top: 0, left: 0 },
      { column: 1, top: 0, left: 419 },
      { column: 2, top: 0, left: 838 },
    ]);
  });

  it("greedy shortest-column assignment, worked example", () => {
    // Heights chosen so every placement is forced, no ties after row 1.
    const { placements, containerHeight } = layoutMasonry(
      [100, 200, 150, 120, 90],
      3,
      10,
      300,
    );
    expect(placements).toEqual([
      { column: 0, top: 0, left: 0 },
      { column: 1, top: 0, left: 310 },
      { column: 2, top: 0, left: 620 },
      { column: 0, top: 110, left: 0 },
      { column: 2, top: 160, left: 620 },
    ]);
    expect(containerHeight).toBe(250);
  });

  it("no overlap inside any column, DOM order kept within a column", () => {
    const heights = [443, 836, 465, 443, 777, 430, 452, 801, 465, 443, 777, 430];
    const gap = 24;
    const { placements } = layoutMasonry(heights, 3, gap, 395);
    const byCol = placementsByColumn(heights, placements);
    for (const [, idxs] of byCol) {
      // DOM order preserved top-to-bottom inside the column.
      expect(idxs).toEqual([...idxs].sort((a, b) => a - b));
      for (let k = 1; k < idxs.length; k++) {
        const prev = idxs[k - 1];
        const cur = idxs[k];
        expect(placements[cur].top).toBeGreaterThanOrEqual(
          placements[prev].top + heights[prev] + gap,
        );
      }
    }
  });

  it("the tall portrait card does not stretch its siblings", () => {
    // The v1.4.53 audit's 1440 row 4: portrait 836 beside 443/465.
    // In masonry each card keeps its own height; the container is
    // the tallest column, not the tallest card times the row count.
    const { placements, containerHeight } = layoutMasonry(
      [836, 443, 465],
      3,
      24,
      395,
    );
    expect(placements[1].top).toBe(0);
    expect(placements[2].top).toBe(0);
    expect(containerHeight).toBe(836);
  });

  it("columns clamp to at least 1 and negative heights to 0", () => {
    const { placements, containerHeight } = layoutMasonry([100, -50], 0, 24, 395);
    expect(placements[0].column).toBe(0);
    expect(placements[1].column).toBe(0);
    expect(placements[1].top).toBe(124);
    expect(containerHeight).toBe(124);
  });
});

describe("masonryColumnCount", () => {
  it("matches the old grid's sm/lg breakpoints", () => {
    expect(masonryColumnCount(0)).toBe(1);
    expect(masonryColumnCount(390)).toBe(1);
    expect(masonryColumnCount(639)).toBe(1);
    expect(masonryColumnCount(640)).toBe(2);
    expect(masonryColumnCount(820)).toBe(2);
    expect(masonryColumnCount(1023)).toBe(2);
    expect(masonryColumnCount(1024)).toBe(3);
    expect(masonryColumnCount(1180)).toBe(3);
    expect(masonryColumnCount(1440)).toBe(3);
  });
});

describe("Desk grid wiring (news.tsx)", () => {
  it("the Desk grid renders through the newsroom layout (v1.4.189)", () => {
    // v1.4.189 §B2: the MasonryGrid Desk grid was replaced by the
    // approved newsroom layout — lead card, top-4 grid, date-grouped
    // article list. MasonryGrid is no longer used on the page.
    expect(NEWS_TSX).not.toContain("MasonryGrid");
    expect(NEWS_TSX).toContain('data-testid="news-lead-story"');
    expect(NEWS_TSX).toContain('data-testid="news-top-four"');
    expect(NEWS_TSX).toContain('data-testid="news-article-list"');
  });

  it("the archive grid stays a plain grid (out of scope, §55)", () => {
    expect(NEWS_TSX).toContain(
      'className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3"',
    );
    // No MasonryGrid usage on the page at all since v1.4.189.
    expect(NEWS_TSX.split("<MasonryGrid").length - 1).toBe(0);
  });

  it("image frames unchanged — no cropping (v1.4.22 rule stands)", () => {
    expect(newsCardAspectClass("/img/cricket.webp")).toBe("aspect-[2/3]");
    expect(newsCardAspectClass("/img/lakshya-sen.webp")).toBe("aspect-[16/9]");
    // v1.4.189: the lead card still uses the orientation-aware frame —
    // the call takes the desk-images lookup now, not a bare `img`.
    expect(NEWS_TSX).toContain("newsCardAspectClass(");
    expect(NEWS_TSX).toContain("newsCardAspectClass(deskImages.get(leadStory.slug)");
  });
});
