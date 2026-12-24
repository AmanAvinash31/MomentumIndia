/**
 * v1.4.196 — trend-web label de-collision; v1.4.208 — slim
 * sport-filter row.
 *
 * Pure helpers, so the row selection and the SVG label placement
 * are unit-testable without rendering the page:
 *
 * - v1.4.208 (Aman: the 53-sport slider felt redundant — slim it
 *   to sports with cards only): the Match Centre sport filter is
 *   one horizontally scrollable row, ALL first (rendered by the
 *   caller), then only the sports that have a derived board card
 *   right now, in palette (FILTER_SPORTS) order. No paging, no
 *   zero-count sports. The row is derived from the live board
 *   counts, so a newly published result adds its sport with no
 *   patch and no hardcoded list.
 * - The trend web's orbital geometry lives here too (moved verbatim
 *   from agent.tsx so the label math has one source of truth). Nodes
 *   never move; only labels shift, and only in y, when two rendered
 *   labels (rank < 7) would otherwise overlap — the Gukesh/Baroda
 *   pair on desktop: both left-side labels ~10px apart vertically
 *   with overlapping x-ranges.
 */
import type { TrendTopicWithCount } from "./match-centre-board";

/* ------------------------------------------------------------------ */
/* Slim sport-filter row (v1.4.208)                                    */
/* ------------------------------------------------------------------ */

/** Minimal shape the row selection needs: a sport key and its
 * derived board-card count. */
export interface CardedSportLike {
  key: string;
  n: number;
}

/** The sports shown in the slim filter row: those with at least
 * one derived board card (n > 0), in palette order. Sports in the
 * palette with no card are omitted; carded sports missing from the
 * palette order list are omitted too (the palette is the board's
 * sport universe — BOARD_SPORTS is the same 53-entry set). */
export function cardedSportRow<T extends CardedSportLike>(
  paletteOrder: readonly { key: string }[],
  sports: readonly T[],
): T[] {
  const byKey = new Map(sports.map((s) => [s.key, s]));
  const row: T[] = [];
  for (const entry of paletteOrder) {
    const sport = byKey.get(entry.key);
    if (sport && sport.n > 0) row.push(sport);
  }
  return row;
}

/* ------------------------------------------------------------------ */
/* Trend-web geometry (moved verbatim from agent.tsx)                  */
/* ------------------------------------------------------------------ */

export interface TrendWebNode {
  topic: TrendTopicWithCount;
  x: number;
  y: number;
  r: number;
  rank: number;
}

/** [first rank, last rank + 1, radius] per ring. */
export const TREND_WEB_RINGS: [number, number, number][] = [
  [0, 3, 95],
  [3, 8, 170],
  [8, 14, 245],
];

export function trendWebNodes(trends: TrendTopicWithCount[]): {
  nodes: TrendWebNode[];
  rings: [number, number, number][];
} {
  const sorted = [...trends];
  const nodes: TrendWebNode[] = [];
  TREND_WEB_RINGS.forEach(([a, b, R], ri) => {
    const n = b - a;
    sorted.slice(a, b).forEach((t, i) => {
      const ang = (i / n) * Math.PI * 2 + ri * 0.6 - Math.PI / 2;
      nodes.push({
        topic: t,
        x: Math.cos(ang) * R,
        y: Math.sin(ang) * R,
        r: 7 + (t.count / 5) * 12,
        rank: a + i,
      });
    });
  });
  return { nodes, rings: TREND_WEB_RINGS };
}

/* ------------------------------------------------------------------ */
/* Trend-web label de-collision                                        */
/* ------------------------------------------------------------------ */

/**
 * Label width estimate: the SVG labels are 600-weight 11px sans, so
 * 7px per character is a deliberate over-estimate — a label the
 * resolver calls clear is clear in the browser too.
 */
export const TREND_LABEL_CHAR_PX = 7;
/** Two label baselines closer than this count as overlapping. */
export const TREND_LABEL_MIN_GAP_PX = 14;
/** Each shift step moves a label down by one line. */
export const TREND_LABEL_SHIFT_PX = 16;

export interface TrendLabelBox {
  id: string;
  rank: number;
  /** Label x-range in SVG units (anchor-aware). */
  x0: number;
  x1: number;
  /** Label baseline y in SVG units (before any shift). */
  y: number;
}

/** The rendered label boxes (rank < 7 only — the SVG renders labels
 * for those ranks and no others). */
export function trendLabelBoxes(nodes: TrendWebNode[]): TrendLabelBox[] {
  return nodes
    .filter((n) => n.rank < 7)
    .map((n) => {
      const x0 = n.x + (n.x < 0 ? -n.r - 5 : n.r + 5);
      const w = n.topic.label.length * TREND_LABEL_CHAR_PX;
      return {
        id: n.topic.id,
        rank: n.rank,
        x0: n.x < 0 ? x0 - w : x0,
        x1: n.x < 0 ? x0 : x0 + w,
        y: n.y + 4,
      };
    });
}

/**
 * Extra y-offset per label id (0 = unshifted). Labels are placed in
 * rank order; a label that would overlap an earlier-placed label's
 * box is shifted down one line at a time until it clears. Nodes are
 * never moved and the x placement is untouched — only the colliding
 * label's baseline moves, so the Gukesh/Rowing pair separates with
 * Rowing (rank 6) shifting down 16 and Gukesh (rank 2) unmoved
 * (v1.4.201: Baroda held rank 6 before the card refresh dropped it).
 */
export function resolveTrendLabelOffsets(nodes: TrendWebNode[]): Map<string, number> {
  const boxes = trendLabelBoxes(nodes).sort((a, b) => a.rank - b.rank);
  const dy = new Map<string, number>();
  for (const b of boxes) {
    let shift = 0;
    let guard = 0;
    while (guard++ < 8) {
      const clash = boxes.some(
        (o) =>
          o.rank < b.rank &&
          Math.abs(o.y + (dy.get(o.id) ?? 0) - (b.y + shift)) < TREND_LABEL_MIN_GAP_PX &&
          b.x0 < o.x1 &&
          o.x0 < b.x1,
      );
      if (!clash) break;
      shift += TREND_LABEL_SHIFT_PX;
    }
    if (shift > 0) dy.set(b.id, shift);
  }
  return dy;
}
