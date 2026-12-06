/**
 * Sport icons for the /events sports filter (v1.4.137, restyled
 * v1.4.139).
 *
 * One small inline-SVG icon per sport, drawn in a single consistent
 * filled style: 24x24 viewBox, solid `currentColor` silhouettes so
 * the icon reads at 19px (white on the dark row, dark on the gold
 * selected row). No emoji, no external images, no new dependency.
 * Icons are decorative (`aria-hidden="true"`); the sport name stays
 * the accessible label and the checkbox stays the selection control.
 *
 * Glyphs are data, not JSX: each glyph is a list of primitives
 * (path / circle / line) so the map stays pure TypeScript and unit
 * tests can verify coverage without rendering. `SportIcon` renders
 * them into an <svg> through a luminance mask: filled shapes are
 * white in the mask, `cut` shapes are black (negative space — the
 * panel lines of a ball, the hole of a racquet ring, the perforations
 * of a pickleball paddle). A `line` renders as a filled capsule
 * (stadium) of half-width `SPORT_ICON_LINE_HALF_WIDTH`, so no
 * stroke is involved anywhere — the rendered SVG carries no
 * `stroke` attribute at all.
 *
 * Mapping rule: a sport gets the glyph that matches it (a cricket
 * bat + ball for Cricket, a shuttlecock for Badminton, a chess pawn
 * for Chess, a running figure for Running/Athletics). Where a sport
 * has no distinctive glyph, it shares a sensible family glyph —
 * every such choice is recorded in PATCH_NOTES §137.7 so the user
 * can ask for a better icon for a specific sport. Any sport value
 * with no entry falls back to the "medal" glyph — never a
 * broken/missing icon.
 *
 * v1.4.139 (filled restyle): the glyphs were stroke outlines
 * (1.8px) in v1.4.137; Aman asked for graphical (filled) icons.
 * Same 82-sport mapping, same glyph concepts — each glyph is now a
 * solid silhouette. Where the outline version relied on a stroke
 * for its meaning, the filled version uses negative space instead
 * (ball seams, racquet rings, stopwatch face, target rings). Two
 * details were dropped because they do not survive at 19px as
 * filled shapes: the tennis/squash racquet strings (the ring +
 * handle + ball still read as a racquet) and the boxing glove's
 * thumb curve (the finger creases remain). Both are recorded in
 * PATCH_NOTES §139.
 */
import React, { useId } from "react";
import type { ReactNode } from "react";

/**
 * One SVG primitive inside the 24x24 viewBox. Everything renders
 * FILLED (`currentColor`); `cut` marks negative space (a hole punched
 * through the silhouette). `line` renders as a filled capsule of
 * half-width `w` (default `SPORT_ICON_LINE_HALF_WIDTH`).
 */
export type SportIconElement =
  | { k: "path"; d: string; cut?: boolean }
  | { k: "circle"; cx: number; cy: number; r: number; cut?: boolean }
  | {
      k: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cut?: boolean;
      w?: number;
    };

export type SportIconGlyph = SportIconElement[];

/** Half-width (px, in the 24x24 viewBox) of a filled line capsule. */
export const SPORT_ICON_LINE_HALF_WIDTH = 1.15;

/**
 * Filled capsule (stadium) path for a line segment: a rectangle of
 * half-width `w` around the segment, capped with semicircles. Used
 * to render `line` primitives as solid shapes (no stroke).
 */
export function capsulePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number = SPORT_ICON_LINE_HALF_WIDTH,
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const f = (n: number) => Math.round(n * 100) / 100;
  if (len < 0.01) {
    // Degenerate segment: a filled disc.
    return `M ${f(x1 - w)} ${f(y1)} a ${w} ${w} 0 1 0 ${f(2 * w)} 0 a ${w} ${w} 0 1 0 ${f(-2 * w)} 0 Z`;
  }
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * w;
  const py = ux * w;
  return (
    `M ${f(x1 + px)} ${f(y1 + py)} ` +
    `L ${f(x2 + px)} ${f(y2 + py)} ` +
    `A ${w} ${w} 0 0 1 ${f(x2 - px)} ${f(y2 - py)} ` +
    `L ${f(x1 - px)} ${f(y1 - py)} ` +
    `A ${w} ${w} 0 0 1 ${f(x1 + px)} ${f(y1 + py)} Z`
  );
}

/**
 * The glyph set. Keys are glyph ids; `SPORT_ICON_BY_SPORT` maps
 * sport names onto them. A glyph may be shared by several sports
 * (e.g. "runner" for Running, Athletics and Para Athletics).
 * All glyphs are filled silhouettes; `cut` elements are the negative
 * space that keeps a glyph readable (ball seams, ring holes).
 */
export const SPORT_ICON_GLYPHS: Record<string, SportIconGlyph> = {
  /** Cricket bat (solid blade + handle) and a ball. */
  cricket: [
    { k: "path", d: "M15.5 2.5 L19.5 6.5 L12.5 13.5 L8.5 9.5 Z" },
    { k: "line", x1: 8.5, y1: 9.5, x2: 5.5, y2: 12.5 },
    { k: "circle", cx: 18.5, cy: 18.5, r: 2.5 },
  ],
  /** Running figure: head, leaning torso, arms, striding legs — all solid capsules. */
  runner: [
    { k: "circle", cx: 16, cy: 4.5, r: 1.8 },
    { k: "line", x1: 15.5, y1: 7, x2: 13.5, y2: 11.5 },
    { k: "line", x1: 13.5, y1: 11.5, x2: 10, y2: 13 },
    { k: "line", x1: 14.8, y1: 8.5, x2: 17.5, y2: 10.5 },
    { k: "line", x1: 14.8, y1: 8.5, x2: 12, y2: 7 },
    { k: "line", x1: 10, y1: 13, x2: 13, y2: 16.5 },
    { k: "line", x1: 13, y1: 16.5, x2: 12, y2: 20 },
    { k: "line", x1: 10, y1: 13, x2: 6.5, y2: 15.5 },
    { k: "line", x1: 6.5, y1: 15.5, x2: 4, y2: 14.5 },
  ],
  /** Chess pawn: round head, solid body, base bar. */
  "chess-pawn": [
    { k: "circle", cx: 12, cy: 6, r: 2.2 },
    { k: "path", d: "M9 19 L10 14.5 C10.5 12.5 11 11 12 10 C13 11 13.5 12.5 14 14.5 L15 19 Z" },
    { k: "line", x1: 7.5, y1: 19, x2: 16.5, y2: 19 },
  ],
  /** Football (soccer ball): solid disc, pentagon hole, seam holes radiating out. */
  "soccer-ball": [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "path", d: "M12 8.5 L15 10.7 L13.8 14 L10.2 14 L9 10.7 Z", cut: true },
    { k: "line", x1: 12, y1: 8.5, x2: 12, y2: 4, cut: true, w: 0.7 },
    { k: "line", x1: 15, y1: 10.7, x2: 18.5, y2: 9.5, cut: true, w: 0.7 },
    { k: "line", x1: 13.8, y1: 14, x2: 16, y2: 17.5, cut: true, w: 0.7 },
    { k: "line", x1: 10.2, y1: 14, x2: 8, y2: 17.5, cut: true, w: 0.7 },
    { k: "line", x1: 9, y1: 10.7, x2: 5.5, y2: 9.5, cut: true, w: 0.7 },
  ],
  /** Shuttlecock: solid fan (two feather-separation holes), solid cork. */
  shuttlecock: [
    { k: "path", d: "M10 15 L14 15 L16.5 7 Q12 4.5 7.5 7 Z" },
    { k: "line", x1: 11, y1: 14.5, x2: 10, y2: 7, cut: true, w: 0.6 },
    { k: "line", x1: 13, y1: 14.5, x2: 14, y2: 7, cut: true, w: 0.6 },
    { k: "path", d: "M10.5 15 L13.5 15 L13 19.5 L11 19.5 Z" },
  ],
  /** Field hockey stick (solid hook band) and a ball. */
  "hockey-stick": [
    { k: "path", d: "M16.8 3 L16.8 14.5 Q16.8 18.8 12.6 18.8 L12.6 21.2 Q19.2 21.2 19.2 14.5 L19.2 3 Z" },
    { k: "circle", cx: 7.5, cy: 20, r: 1.6 },
  ],
  /** Tennis racquet: solid ring, string holes, handle, ball. */
  "tennis-racquet": [
    { k: "circle", cx: 14, cy: 9, r: 5.5 },
    { k: "circle", cx: 14, cy: 9, r: 4, cut: true },
    { k: "line", x1: 10.8, y1: 6.2, x2: 17.2, y2: 11.8, w: 0.55 },
    { k: "line", x1: 17.2, y1: 6.2, x2: 10.8, y2: 11.8, w: 0.55 },
    { k: "line", x1: 10.5, y1: 13.5, x2: 6, y2: 18 },
    { k: "circle", cx: 19.5, cy: 19.5, r: 1.8 },
  ],
  /** Dumbbell: solid bar and four solid plates. */
  dumbbell: [
    { k: "line", x1: 4, y1: 12, x2: 20, y2: 12 },
    { k: "line", x1: 5, y1: 8.5, x2: 5, y2: 15.5 },
    { k: "line", x1: 8, y1: 10, x2: 8, y2: 14 },
    { k: "line", x1: 16, y1: 10, x2: 16, y2: 14 },
    { k: "line", x1: 19, y1: 8.5, x2: 19, y2: 15.5 },
  ],
  /** Basketball: solid disc, seam holes (curved band, cross, arcs). */
  basketball: [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "path", d: "M11.2 3.5 C9.2 8 9.2 16 11.2 20.5 L12.8 20.5 C10.8 16 10.8 8 12.8 3.5 Z", cut: true },
    { k: "line", x1: 3.5, y1: 12, x2: 20.5, y2: 12, cut: true, w: 0.8 },
    { k: "path", d: "M4.5 6.2 C9 9.2 15 9.2 19.5 6.2 L19.5 7.8 C15 10.8 9 10.8 4.5 7.8 Z", cut: true },
    { k: "path", d: "M4.5 16.2 C9 13.2 15 13.2 19.5 16.2 L19.5 17.8 C15 14.8 9 14.8 4.5 17.8 Z", cut: true },
  ],
  /** Boxing glove: solid mitt, thumb-crease hole, wrist-strap hole. */
  "boxing-glove": [
    { k: "path", d: "M9 3.5 C14 3.5 18 7.5 18 12.5 C18 17 15 20 11 20 C7 20 5 17.5 5 13.5 C5 9 6 3.5 9 3.5 Z" },
    { k: "line", x1: 8, y1: 11, x2: 12.5, y2: 14.5, cut: true, w: 0.7 },
    { k: "line", x1: 6, y1: 16.5, x2: 16, y2: 16.5, cut: true, w: 0.8 },
  ],
  /** Handball: solid ball with two solid motion strokes. */
  "ball-arc": [
    { k: "circle", cx: 11, cy: 13.5, r: 6.5 },
    { k: "line", x1: 17, y1: 5, x2: 19.5, y2: 12 },
    { k: "line", x1: 19.5, y1: 3, x2: 21.5, y2: 10.5 },
  ],
  /** Shooting target: solid disc, ring hole, solid middle, centre hole, ticks. */
  target: [
    { k: "circle", cx: 12, cy: 12, r: 8 },
    { k: "circle", cx: 12, cy: 12, r: 6, cut: true },
    { k: "circle", cx: 12, cy: 12, r: 4.5 },
    { k: "circle", cx: 12, cy: 12, r: 1.8, cut: true },
    { k: "line", x1: 12, y1: 1.2, x2: 12, y2: 4 },
    { k: "line", x1: 12, y1: 20, x2: 12, y2: 22.8 },
    { k: "line", x1: 1.2, y1: 12, x2: 4, y2: 12 },
    { k: "line", x1: 20, y1: 12, x2: 22.8, y2: 12 },
  ],
  /** Archery: solid bow band, string, arrow, arrowhead. */
  "bow-arrow": [
    { k: "path", d: "M6 3 Q13 12 6 21 L7.8 21 Q14.8 12 7.8 3 Z" },
    { k: "line", x1: 6, y1: 3, x2: 6, y2: 21 },
    { k: "line", x1: 6, y1: 12, x2: 21, y2: 12 },
    { k: "line", x1: 18, y1: 9, x2: 21, y2: 12 },
    { k: "line", x1: 18, y1: 15, x2: 21, y2: 12 },
  ],
  /** Bicycle: two solid ring wheels, solid frame, seat, handlebar. */
  bicycle: [
    { k: "circle", cx: 6.5, cy: 16.5, r: 3.2 },
    { k: "circle", cx: 6.5, cy: 16.5, r: 1.9, cut: true },
    { k: "circle", cx: 17.5, cy: 16.5, r: 3.2 },
    { k: "circle", cx: 17.5, cy: 16.5, r: 1.9, cut: true },
    { k: "line", x1: 6.5, y1: 16.5, x2: 10.5, y2: 10 },
    { k: "line", x1: 10.5, y1: 10, x2: 13.5, y2: 16.5 },
    { k: "line", x1: 10.5, y1: 10, x2: 16, y2: 10 },
    { k: "line", x1: 16, y1: 10, x2: 17.5, y2: 16.5 },
    { k: "line", x1: 13.5, y1: 16.5, x2: 17.5, y2: 16.5 },
    { k: "line", x1: 9, y1: 8, x2: 11, y2: 10 },
    { k: "line", x1: 16, y1: 10, x2: 18.5, y2: 7.5 },
  ],
  /** Person with arms out (raider stance) — Kabaddi. */
  person: [
    { k: "circle", cx: 12, cy: 5, r: 2 },
    { k: "line", x1: 12, y1: 8, x2: 12, y2: 14 },
    { k: "line", x1: 12, y1: 10, x2: 7, y2: 12 },
    { k: "line", x1: 12, y1: 10, x2: 17, y2: 12 },
    { k: "line", x1: 12, y1: 14, x2: 8, y2: 20 },
    { k: "line", x1: 12, y1: 14, x2: 16, y2: 20 },
  ],
  /** Trophy: solid cup, solid handle strokes, stem, base, foot. */
  trophy: [
    { k: "path", d: "M7 4 L17 4 L17 9 C17 12 15 14 12 14 C9 14 7 12 7 9 Z" },
    { k: "line", x1: 7, y1: 5, x2: 4.5, y2: 8.5 },
    { k: "line", x1: 17, y1: 5, x2: 19.5, y2: 8.5 },
    { k: "line", x1: 12, y1: 14, x2: 12, y2: 17 },
    { k: "line", x1: 9.5, y1: 17, x2: 14.5, y2: 17 },
    { k: "line", x1: 8.5, y1: 20, x2: 15.5, y2: 20 },
  ],
  /** Checkered flag on a pole — Motorsport. Solid field, checkered holes. */
  flag: [
    { k: "line", x1: 6, y1: 3, x2: 6, y2: 21 },
    { k: "path", d: "M6 4 L20 4 L20 12 L6 12 Z" },
    { k: "path", d: "M9.5 4 L13 4 L13 8 L9.5 8 Z", cut: true },
    { k: "path", d: "M16.5 4 L20 4 L20 8 L16.5 8 Z", cut: true },
    { k: "path", d: "M6 8 L9.5 8 L9.5 12 L6 12 Z", cut: true },
    { k: "path", d: "M13 8 L16.5 8 L16.5 12 L13 12 Z", cut: true },
  ],
  /** Netball: solid hoop ring above a solid ball. */
  "ball-hoop": [
    { k: "circle", cx: 12, cy: 5.5, r: 2.2 },
    { k: "circle", cx: 12, cy: 5.5, r: 1.2, cut: true },
    { k: "line", x1: 12, y1: 7.7, x2: 12, y2: 9.5 },
    { k: "circle", cx: 12, cy: 15.5, r: 5.5 },
  ],
  /** Rugby ball: solid ellipse, lace holes. */
  "rugby-ball": [
    { k: "path", d: "M5 12 C8 7.5 16 7.5 19 12 C16 16.5 8 16.5 5 12 Z" },
    { k: "line", x1: 10, y1: 12, x2: 14, y2: 12, cut: true, w: 0.7 },
    { k: "line", x1: 11, y1: 10.8, x2: 11, y2: 13.2, cut: true, w: 0.6 },
    { k: "line", x1: 12.5, y1: 10.8, x2: 12.5, y2: 13.2, cut: true, w: 0.6 },
  ],
  /** Table tennis paddle (solid disc) and a ball. */
  "table-paddle": [
    { k: "circle", cx: 10, cy: 10, r: 6 },
    { k: "line", x1: 14, y1: 14, x2: 19, y2: 19 },
    { k: "circle", cx: 19, cy: 5, r: 2 },
  ],
  /** Stopwatch — Triathlon (timed endurance race). Solid ring face, solid hands, crown. */
  stopwatch: [
    { k: "circle", cx: 12, cy: 13.5, r: 7.5 },
    { k: "circle", cx: 12, cy: 13.5, r: 6, cut: true },
    { k: "line", x1: 12, y1: 13.5, x2: 12, y2: 9 },
    { k: "line", x1: 12, y1: 13.5, x2: 15, y2: 15.5 },
    { k: "line", x1: 12, y1: 6, x2: 12, y2: 3.5 },
    { k: "line", x1: 9.5, y1: 3.5, x2: 14.5, y2: 3.5 },
  ],
  /** Kettlebell — Functional fitness. Solid bell, solid handle band. */
  kettlebell: [
    { k: "path", d: "M12 10 C15.5 10 18 13 18 16 C18 19 15.5 21 12 21 C8.5 21 6 19 6 16 C6 13 8.5 10 12 10 Z" },
    { k: "path", d: "M9 10 C9 6 10 4 12 4 C14 4 15 6 15 10 L13.2 10 C13.2 7 12.8 5.8 12 5.8 C11.2 5.8 10.8 7 10.8 10 Z" },
  ],
  /** Martial-arts belt with hanging ends — Judo, Ju-Jitsu. */
  belt: [
    { k: "path", d: "M4 9 L20 9 L20 13 L4 13 Z" },
    { k: "line", x1: 11, y1: 13, x2: 10, y2: 18 },
    { k: "line", x1: 13, y1: 13, x2: 14, y2: 18 },
  ],
  /** Fist — striking martial arts (Karate, Taekwondo, Muaythai, …). Solid fist, finger-crease holes. */
  fist: [
    { k: "path", d: "M7 11 C7 8 9 6 12 6 C16 6 18 8 18 11 L18 14 C18 18 15 20 12 20 C8 20 6 17 6 14 Z" },
    { k: "line", x1: 9.5, y1: 10, x2: 9.5, y2: 13, cut: true, w: 0.6 },
    { k: "line", x1: 12, y1: 10, x2: 12, y2: 13, cut: true, w: 0.6 },
    { k: "line", x1: 14.5, y1: 10, x2: 14.5, y2: 13, cut: true, w: 0.6 },
    { k: "line", x1: 6.5, y1: 13, x2: 9.5, y2: 15.5, cut: true, w: 0.6 },
  ],
  /** Swimmer: head, solid body strokes, two solid wave bands. */
  swimmer: [
    { k: "circle", cx: 16, cy: 6, r: 1.8 },
    { k: "line", x1: 14, y1: 8, x2: 10, y2: 11 },
    { k: "line", x1: 10, y1: 11, x2: 6, y2: 10 },
    { k: "path", d: "M3 16 Q5.5 14 8 16 Q10.5 18 13 16 Q15.5 14 18 16 Q20 17.5 21 16" },
    { k: "path", d: "M3 20 Q5.5 18 8 20 Q10.5 22 13 20 Q15.5 18 18 20" },
  ],
  /** Sailboat: solid hull, mast, two solid sails. */
  sailboat: [
    { k: "path", d: "M4 15 L20 15 L17 19 L7 19 Z" },
    { k: "line", x1: 12, y1: 15, x2: 12, y2: 4 },
    { k: "path", d: "M12.8 4.5 L12.8 13.5 L18.5 13.5 Z" },
    { k: "path", d: "M11.2 5 L11.2 13.5 L6.5 13.5 Z" },
  ],
  /** Surfing: solid wave band and a board. */
  surf: [
    { k: "path", d: "M3 13 C6 8 10 8 12 12 C14 16 18 16 21 12 L21 15 C18 19 14 19 12 15 C10 11 6 11 3 16 Z" },
    { k: "line", x1: 4, y1: 18, x2: 20, y2: 18 },
  ],
  /** Windsurfing: board, mast, solid triangular sail. */
  windsurf: [
    { k: "line", x1: 4, y1: 19, x2: 20, y2: 19 },
    { k: "line", x1: 12, y1: 19, x2: 12, y2: 6 },
    { k: "path", d: "M12 6 L12 17 L19 17 Z" },
  ],
  /** Canoe / kayak: solid hull and a diagonal paddle. */
  "paddle-boat": [
    { k: "path", d: "M3 15 L21 15 L18 19 L6 19 Z" },
    { k: "line", x1: 9, y1: 4, x2: 14, y2: 13 },
    { k: "line", x1: 14, y1: 13, x2: 17, y2: 16 },
  ],
  /** Rowing: solid hull and two crossed oars. */
  "row-boat": [
    { k: "path", d: "M3 15 L21 15 L18 19 L6 19 Z" },
    { k: "line", x1: 7, y1: 5, x2: 12, y2: 14 },
    { k: "line", x1: 17, y1: 5, x2: 12, y2: 14 },
  ],
  /** Golf: flag on a pole and a ball. */
  "golf-flag": [
    { k: "line", x1: 7, y1: 4, x2: 7, y2: 20 },
    { k: "path", d: "M7 4 L16 7 L7 10 Z" },
    { k: "circle", cx: 17, cy: 18.5, r: 2 },
  ],
  /** Gymnastics rings: two straps, two solid rings. */
  rings: [
    { k: "line", x1: 9, y1: 3, x2: 9, y2: 12 },
    { k: "line", x1: 15, y1: 3, x2: 15, y2: 12 },
    { k: "circle", cx: 9, cy: 15, r: 3 },
    { k: "circle", cx: 9, cy: 15, r: 1.7, cut: true },
    { k: "circle", cx: 15, cy: 15, r: 3 },
    { k: "circle", cx: 15, cy: 15, r: 1.7, cut: true },
  ],
  /** Skateboard: solid curved deck, trucks, two wheels. */
  skateboard: [
    { k: "path", d: "M4 15 Q12 12 20 15" },
    { k: "line", x1: 8, y1: 15.5, x2: 8, y2: 17.2 },
    { k: "line", x1: 16, y1: 15.5, x2: 16, y2: 17.2 },
    { k: "circle", cx: 8, cy: 18.8, r: 1.4 },
    { k: "circle", cx: 16, cy: 18.8, r: 1.4 },
  ],
  /** Sport climbing: two solid peaks and a summit flag. */
  mountain: [
    { k: "path", d: "M3 19 L9 7 L13 14 L16 9 L21 19 Z" },
    { k: "line", x1: 9, y1: 7, x2: 9, y2: 4 },
    { k: "path", d: "M9 4 L12 5.2 L9 6.4" },
  ],
  /** Mallet and ball — Polo, Woodball. */
  mallet: [
    { k: "path", d: "M4 6 L10 6 L10 9 L4 9 Z" },
    { k: "line", x1: 7, y1: 9, x2: 16, y2: 18 },
    { k: "circle", cx: 18.5, cy: 19.5, r: 1.8 },
  ],
  /** Roller skate: solid boot and two wheels. */
  "roller-skate": [
    { k: "path", d: "M7 4 L7 13 L18 13 L19.5 16.5 L7 16.5 Z" },
    { k: "circle", cx: 10, cy: 19, r: 1.4 },
    { k: "circle", cx: 16, cy: 19, r: 1.4 },
  ],
  /** Fencing: two crossed solid foils with solid guards. */
  foil: [
    { k: "line", x1: 5, y1: 19, x2: 19, y2: 5 },
    { k: "line", x1: 19, y1: 19, x2: 5, y2: 5 },
    { k: "circle", cx: 15.5, cy: 8.5, r: 1.5 },
    { k: "circle", cx: 8.5, cy: 8.5, r: 1.5 },
  ],
  /** Billiards / snooker: solid 8-ball, two holes stacked as "8". */
  "eight-ball": [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "circle", cx: 12, cy: 10.3, r: 1.3, cut: true },
    { k: "circle", cx: 12, cy: 13.9, r: 1.5, cut: true },
  ],
  /** Esports: solid gamepad, D-pad hole, button holes. */
  gamepad: [
    { k: "path", d: "M7 8 L17 8 C19.5 8 21 10 20.5 13 L19.5 17 C19 19 17 19.5 15.5 18 L12 16.5 L8.5 18 C7 19.5 5 19 4.5 17 L3.5 13 C3 10 4.5 8 7 8 Z" },
    { k: "line", x1: 8, y1: 11.5, x2: 8, y2: 14.5, cut: true, w: 0.7 },
    { k: "line", x1: 6.5, y1: 13, x2: 9.5, y2: 13, cut: true, w: 0.7 },
    { k: "circle", cx: 15.5, cy: 12, r: 1, cut: true },
    { k: "circle", cx: 17.5, cy: 13.5, r: 1, cut: true },
  ],
  /** Bridge: two overlapping solid playing cards, diamond hole. */
  cards: [
    { k: "path", d: "M6 4 L15 4 L15 16 L6 16 Z" },
    { k: "path", d: "M9 8 L18 8 L18 20 L9 20 Z" },
    { k: "path", d: "M10.5 8.5 L12 10.5 L10.5 12.5 L9 10.5 Z", cut: true },
  ],
  /** Yoga: seated figure — head, torso, solid crossed-legs base, arms. */
  lotus: [
    { k: "circle", cx: 12, cy: 6, r: 1.8 },
    { k: "line", x1: 12, y1: 9, x2: 12, y2: 14 },
    { k: "path", d: "M6 19 Q12 14 18 19" },
    { k: "line", x1: 12, y1: 10, x2: 8, y2: 13 },
    { k: "line", x1: 12, y1: 10, x2: 16, y2: 13 },
  ],
  /** Tug of War: solid wavy rope band with a centre flag. */
  rope: [
    { k: "path", d: "M3 12 Q6 10 9 12 Q12 14 15 12 Q18 10 21 12 L21 14 Q18 12 15 14 Q12 16 9 14 Q6 12 3 14 Z" },
    { k: "line", x1: 12, y1: 12, x2: 12, y2: 7 },
    { k: "path", d: "M12 7 L15 8.5 L12 10" },
  ],
  /** Pickleball: solid perforated paddle (three holes) and a ball. */
  "pickle-paddle": [
    { k: "circle", cx: 11, cy: 9, r: 5.5 },
    { k: "circle", cx: 9.5, cy: 8, r: 0.7, cut: true },
    { k: "circle", cx: 12.5, cy: 8, r: 0.7, cut: true },
    { k: "circle", cx: 11, cy: 11, r: 0.7, cut: true },
    { k: "line", x1: 14.5, y1: 13.5, x2: 19, y2: 18 },
    { k: "circle", cx: 19.5, cy: 5, r: 1.8 },
  ],
  /** Sepak Takraw: solid woven rattan ball (seam holes). */
  "rattan-ball": [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "path", d: "M11.2 3.5 C9.2 8 9.2 16 11.2 20.5 L12.8 20.5 C10.8 16 10.8 8 12.8 3.5 Z", cut: true },
    { k: "line", x1: 3.5, y1: 12, x2: 20.5, y2: 12, cut: true, w: 0.8 },
    { k: "line", x1: 6, y1: 6, x2: 18, y2: 18, cut: true, w: 0.8 },
    { k: "line", x1: 18, y1: 6, x2: 6, y2: 18, cut: true, w: 0.8 },
  ],
  /** Winter sports: solid snowflake (six arms, two ticks). */
  snowflake: [
    { k: "line", x1: 12, y1: 3, x2: 12, y2: 21 },
    { k: "line", x1: 4.2, y1: 7.5, x2: 19.8, y2: 16.5 },
    { k: "line", x1: 19.8, y1: 7.5, x2: 4.2, y2: 16.5 },
    { k: "line", x1: 12, y1: 3, x2: 9.5, y2: 5.5 },
    { k: "line", x1: 12, y1: 3, x2: 14.5, y2: 5.5 },
    { k: "line", x1: 4.2, y1: 7.5, x2: 7, y2: 7.5 },
    { k: "line", x1: 19.8, y1: 7.5, x2: 17, y2: 7.5 },
  ],
  /** Ice hockey: solid stick band and a solid puck. */
  "ice-hockey": [
    { k: "path", d: "M15.8 3 L15.8 14 Q15.8 17.8 12 17.8 L12 20.2 Q18.2 20.2 18.2 14 L18.2 3 Z" },
    { k: "path", d: "M4 18.5 L9 18.5 L9 21 L4 21 Z" },
  ],
  /** Barbell — Powerlifting, Weightlifting. Solid bar and plates. */
  barbell: [
    { k: "line", x1: 3, y1: 12, x2: 21, y2: 12 },
    { k: "line", x1: 5, y1: 8, x2: 5, y2: 16 },
    { k: "line", x1: 8, y1: 9.5, x2: 8, y2: 14.5 },
    { k: "line", x1: 16, y1: 9.5, x2: 16, y2: 14.5 },
    { k: "line", x1: 19, y1: 8, x2: 19, y2: 16 },
  ],
  /** Plain ball — Ball Badminton (wool ball, not a shuttle). Solid disc, seam hole. */
  ball: [
    { k: "circle", cx: 12, cy: 12, r: 8 },
    { k: "path", d: "M4.5 11.2 Q12 7.2 19.5 11.2 L19.5 12.8 Q12 8.8 4.5 12.8 Z", cut: true },
  ],
  /** Baseball / softball: solid bat and a ball. */
  "softball-bat": [
    { k: "path", d: "M16 3 L18.5 5.5 L13 11 L10.5 8.5 Z" },
    { k: "line", x1: 10.5, y1: 8.5, x2: 7, y2: 12 },
    { k: "circle", cx: 17.5, cy: 18, r: 2.5 },
  ],
  /** Crossed swords — Gatka, Thang-Ta (bladed-weapon arts). */
  swords: [
    { k: "line", x1: 5, y1: 19, x2: 18, y2: 6 },
    { k: "line", x1: 19, y1: 19, x2: 6, y2: 6 },
    { k: "line", x1: 14, y1: 7, x2: 18, y2: 11 },
    { k: "line", x1: 6, y1: 11, x2: 10, y2: 7 },
  ],
  /** Crossed sticks — Gilli-Danda (stylised peg-and-stick game). */
  sticks: [
    { k: "line", x1: 4, y1: 20, x2: 18, y2: 6 },
    { k: "line", x1: 9, y1: 16, x2: 14, y2: 12 },
  ],
  /** Torch — Indigenous Games (traditional games). Solid flame, rim, handle. */
  torch: [
    { k: "path", d: "M12 3 C14 6 15 8 15 10.5 C15 13 13.5 15 12 15 C10.5 15 9 13 9 10.5 C9 8 10 6 12 3 Z" },
    { k: "line", x1: 8.5, y1: 15, x2: 15.5, y2: 15 },
    { k: "path", d: "M10 16 L14 16 L13 21 L11 21 Z" },
  ],
  /** Pole with ring and base — Mallakhamb (stylised pole). */
  pole: [
    { k: "line", x1: 12, y1: 3, x2: 12, y2: 21 },
    { k: "line", x1: 8, y1: 21, x2: 16, y2: 21 },
    { k: "circle", cx: 12, cy: 8, r: 2 },
    { k: "circle", cx: 12, cy: 8, r: 1.1, cut: true },
  ],
  /** Hurdle — Obstacle course racing. */
  hurdle: [
    { k: "line", x1: 4, y1: 11, x2: 20, y2: 11 },
    { k: "line", x1: 6, y1: 11, x2: 6, y2: 20 },
    { k: "line", x1: 18, y1: 11, x2: 18, y2: 20 },
    { k: "line", x1: 4, y1: 14, x2: 20, y2: 14 },
  ],
  /** Beach ball — Multi-sport (beach sports). Solid disc, panel holes. */
  "beach-ball": [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "line", x1: 12, y1: 3.5, x2: 12, y2: 20.5, cut: true, w: 0.8 },
    { k: "path", d: "M4 8.2 Q12 11.2 20 8.2 L20 9.8 Q12 12.8 4 9.8 Z", cut: true },
    { k: "path", d: "M4 14.2 Q12 11.2 20 14.2 L20 15.8 Q12 12.8 4 15.8 Z", cut: true },
  ],
  /** Squash racquet: solid ring, string holes, long handle. */
  "squash-racquet": [
    { k: "circle", cx: 13.5, cy: 8.5, r: 5 },
    { k: "circle", cx: 13.5, cy: 8.5, r: 3.7, cut: true },
    { k: "line", x1: 10.8, y1: 6.2, x2: 16.2, y2: 10.8, w: 0.55 },
    { k: "line", x1: 16.2, y1: 6.2, x2: 10.8, y2: 10.8, w: 0.55 },
    { k: "line", x1: 10, y1: 12.5, x2: 5, y2: 18 },
  ],
  /** Volleyball: solid disc, panel holes. */
  volleyball: [
    { k: "circle", cx: 12, cy: 12, r: 8.5 },
    { k: "path", d: "M11.2 3.5 C9.2 8 9.2 16 11.2 20.5 L12.8 20.5 C10.8 16 10.8 8 12.8 3.5 Z", cut: true },
    { k: "path", d: "M4 7.2 C8 9.2 16 9.2 20 7.2 L20 8.8 C16 10.8 8 10.8 4 8.8 Z", cut: true },
    { k: "path", d: "M4 15.2 C8 13.2 16 13.2 20 15.2 L20 16.8 C16 14.8 8 14.8 4 16.8 Z", cut: true },
  ],
  /** Water polo: solid ball over a solid wave band. */
  "ball-waves": [
    { k: "circle", cx: 12, cy: 10, r: 6.5 },
    { k: "path", d: "M3 18 Q6 16 9 18 Q12 20 15 18 Q18 16 21 18 L21 20 Q18 18 15 20 Q12 22 9 20 Q6 18 3 20 Z" },
  ],
  /** Medal — the universal fallback glyph. Solid ribbons and disc, centre hole. */
  medal: [
    { k: "line", x1: 8, y1: 4, x2: 10.5, y2: 10 },
    { k: "line", x1: 16, y1: 4, x2: 13.5, y2: 10 },
    { k: "circle", cx: 12, cy: 14.5, r: 5.5 },
    { k: "circle", cx: 12, cy: 14.5, r: 1.5, cut: true },
  ],
};

/**
 * Sport name → glyph id. All 82 sport values in the directory
 * (count order, verified against the shipped inventory 27 Nov 2026).
 *
 * DISTINCT values that share a glyph are listed separately on
 * purpose: "Kho Kho" and "Kho-Kho" are two different sport values
 * (both count 2); "Multi-sport", "Multi-sport (beach sports)",
 * "Multi-sport (para)" and "Multi-sport (school)" are four distinct
 * values; "Canoeing" and "Canoeing and Kayaking" are two distinct
 * values. Each must resolve — see the tests.
 */
export const SPORT_ICON_BY_SPORT: Record<string, string> = {
  Cricket: "cricket",
  Athletics: "runner",
  Chess: "chess-pawn",
  Football: "soccer-ball",
  Running: "runner",
  Badminton: "shuttlecock",
  Hockey: "hockey-stick",
  Tennis: "tennis-racquet",
  Wrestling: "dumbbell",
  Basketball: "basketball",
  Boxing: "boxing-glove",
  Handball: "ball-arc",
  Shooting: "target",
  Archery: "bow-arrow",
  Cycling: "bicycle",
  Kabaddi: "person",
  "Multi-sport": "trophy",
  Motorsport: "flag",
  Netball: "ball-hoop",
  Rugby: "rugby-ball",
  "Table Tennis": "table-paddle",
  Triathlon: "stopwatch",
  "Functional fitness": "kettlebell",
  Judo: "belt",
  Squash: "squash-racquet",
  Volleyball: "volleyball",
  "Ice Hockey": "ice-hockey",
  Powerlifting: "barbell",
  Softball: "softball-bat",
  Taekwondo: "fist",
  Weightlifting: "barbell",
  "Winter sports": "snowflake",
  Bodybuilding: "dumbbell",
  Golf: "golf-flag",
  Gymnastics: "rings",
  Karate: "fist",
  "Obstacle course racing": "hurdle",
  "Para Athletics": "runner",
  Sailing: "sailboat",
  Skateboarding: "skateboard",
  "Ball Badminton": "ball",
  Baseball: "softball-bat",
  "Billiards and Snooker": "eight-ball",
  Esports: "gamepad",
  Fencing: "foil",
  Kalaripayattu: "fist",
  "Kho Kho": "runner",
  "Kho-Kho": "runner",
  "Pencak Silat": "fist",
  Polo: "mallet",
  "Roller Sports": "roller-skate",
  Rowing: "row-boat",
  Swimming: "swimmer",
  "Thang-Ta": "swords",
  Wushu: "fist",
  Aquatics: "swimmer",
  "Arm Wrestling": "dumbbell",
  Bridge: "cards",
  Canoeing: "paddle-boat",
  "Canoeing and Kayaking": "paddle-boat",
  Gatka: "swords",
  "Gilli-Danda": "sticks",
  "Indigenous Games": "torch",
  "Ju-Jitsu": "belt",
  Kickboxing: "fist",
  Mallakhamb: "pole",
  Muaythai: "fist",
  "Multi-sport (beach sports)": "beach-ball",
  "Multi-sport (para)": "trophy",
  "Multi-sport (school)": "trophy",
  "Open-water swimming": "swimmer",
  "Para Swimming": "swimmer",
  "Para-sports": "trophy",
  Pickleball: "pickle-paddle",
  "Sepak Takraw": "rattan-ball",
  "Sport Climbing": "mountain",
  Surfing: "surf",
  "Tug of War": "rope",
  "Water Polo": "ball-waves",
  Windsurfing: "windsurf",
  Woodball: "mallet",
  Yoga: "lotus",
};

/** Glyph id used when a sport has no entry — never a missing icon. */
export const SPORT_ICON_FALLBACK_GLYPH = "medal";

/** Glyph id for a sport name; falls back to the medal glyph. */
export function sportIconGlyphId(sport: string): string {
  return SPORT_ICON_BY_SPORT[sport] ?? SPORT_ICON_FALLBACK_GLYPH;
}

/** Glyph primitives for a sport name (fallback included). */
export function sportIconGlyph(sport: string): SportIconGlyph {
  return (
    SPORT_ICON_GLYPHS[sportIconGlyphId(sport)] ??
    SPORT_ICON_GLYPHS[SPORT_ICON_FALLBACK_GLYPH]
  );
}

/**
 * One glyph element rendered into the mask: filled shapes are
 * white (visible), `cut` shapes are black (negative space).
 */
function MaskShape({ el }: { el: SportIconElement }): ReactNode {
  const fill = el.cut ? "#000" : "#fff";
  if (el.k === "path") {
    return <path d={el.d} fill={fill} />;
  }
  if (el.k === "circle") {
    return <circle cx={el.cx} cy={el.cy} r={el.r} fill={fill} />;
  }
  return (
    <path
      d={capsulePath(el.x1, el.y1, el.x2, el.y2, el.w ?? SPORT_ICON_LINE_HALF_WIDTH)}
      fill={fill}
    />
  );
}

/**
 * The decorative sport icon. 24x24 viewBox, rendered 19x19px,
 * FILLED `currentColor` (white on the dark row, dark on the gold
 * selected row) — no stroke anywhere. The silhouette is cut through
 * a luminance mask so `cut` elements punch real holes (ball seams,
 * ring holes, paddle perforations). `aria-hidden` — the sport name
 * is the accessible label.
 */
export function SportIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}): ReactNode {
  const glyph = sportIconGlyph(name);
  const maskId = `eh-sport-icon-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 24 24"
      width="19"
      height="19"
      aria-hidden="true"
      className={className}
      data-testid="hub-sport-icon"
    >
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="24"
          height="24"
        >
          {glyph.map((el, i) => (
            <MaskShape key={i} el={el} />
          ))}
        </mask>
      </defs>
      <rect
        x="0"
        y="0"
        width="24"
        height="24"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}
