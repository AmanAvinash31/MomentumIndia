/**
 * Order-preserving masonry layout (v1.4.55) — News Desk cards.
 *
 * Why this exists: the /news Desk grid is a CSS grid, so every card in
 * a row is stretched to the tallest card in that row. A portrait-photo
 * card (cricket.webp, 2/3 frame per the v1.4.22 no-cut rule) is ~590px
 * of image alone, so its row runs ~836px against ~443px for a
 * landscape row, and the landscape siblings show ~250px of empty
 * space between their dek and "Read our story" (audit 19 Nov 2026,
 * ~/workspace/v1.4.53-news-layout/). Nothing is broken — layout only.
 *
 * Why not CSS multi-column: `columns` fills column 1 first, so the
 * 2nd-newest story would sit BELOW the newest instead of to its
 * right — the visual sequence would stop being newest-first,
 * left-to-right, top-to-bottom. CSS `grid-template-rows: masonry`
 * is still only in Firefox behind a flag. So the placement is
 * computed here, in DOM order, and applied by <MasonryGrid />:
 * each card goes to the shortest column so far. The first `columns`
 * cards always form the top row in order (newest first, left to
 * right), and within any column the DOM order is top-to-bottom —
 * that is the order guarantee this layout makes, and the unit
 * tests pin it. Screen-reader / tab order is untouched (the DOM
 * never moves; only visual positions change).
 *
 * No cropping: this only positions cards. The image frames are
 * exactly the v1.4.22 ones (16/9 or 2/3 via newsCardAspectClass);
 * nothing here resizes, crops or re-fits an image.
 *
 * Leaflet-free, so the unit test can import it without pulling in
 * the page.
 */

export interface MasonryPlacement {
  /** Column index, 0-based, left to right. */
  column: number;
  /** Pixels from the container's top edge. */
  top: number;
  /** Pixels from the container's left edge. */
  left: number;
}

export interface MasonryLayout {
  placements: MasonryPlacement[];
  /** Height the container must be for every card to fit. */
  containerHeight: number;
}

/**
 * Place `heights.length` items (in DOM order) into `columns` columns
 * of width `columnWidth`, separated by `gap` px both ways. Greedy:
 * each item goes to the currently shortest column. `columns` is
 * clamped to >= 1; an empty input lays out to height 0.
 */
export function layoutMasonry(
  heights: number[],
  columns: number,
  gap: number,
  columnWidth: number,
): MasonryLayout {
  const cols = Math.max(1, Math.floor(columns));
  const colHeights = new Array<number>(cols).fill(0);
  const placements: MasonryPlacement[] = heights.map((h) => {
    // Shortest column wins; ties go to the leftmost, so the first
    // `cols` items fill the top row left to right, in DOM order.
    let column = 0;
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[column]) column = c;
    }
    const top = colHeights[column];
    colHeights[column] = top + Math.max(0, h) + gap;
    return { column, top, left: column * (columnWidth + gap) };
  });
  const containerHeight =
    placements.length === 0 ? 0 : Math.max(...colHeights) - gap;
  return { placements, containerHeight };
}

/**
 * Column count for the Desk grid, matching its Tailwind breakpoints:
 * 1 column below sm (640px), 2 from sm, 3 from lg (1024px).
 */
export function masonryColumnCount(containerWidth: number): number {
  if (containerWidth >= 1024) return 3;
  if (containerWidth >= 640) return 2;
  return 1;
}
