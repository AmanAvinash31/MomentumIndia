/**
 * v1.4.89 tests — Medal Droughts colour scale (Aman, 22 Nov 2026).
 *
 * The "ALL FORMATS" treemap and the decade heatmap on /legacy had the
 * colour scale inverted: the biggest block (Athletics, 357) was the
 * lightest and smaller blocks were darker. The rule, from Aman: darker
 * colour = more medals, gradually brighter = fewer, in the treemap and
 * the decade heatmap, decade-wise.
 *
 * Pins:
 *  - heatRGB (the single colour function in legacy-hub-runtime.ts,
 *    driving both the treemap and the heatmap) is monotonic: a larger
 *    count is never lighter than a smaller count; Athletics 357 is the
 *    darkest (dark navy #263066) and the smallest treemap count (29,
 *    Table tennis) the lightest; the scale is clamped, so a count above
 *    the max (the "Other" tile is 736 at 390px against a 357 max)
 *    never extrapolates past the darkest colour;
 *  - the legend gradient runs light (Fewer) → dark (More);
 *  - the heatmap's max-cell label reads "Darkest cell", not
 *    "Brightest cell";
 *  - the "Other" treemap tile carries an inline background from
 *    heatColor/heatText, so it sits in the scale instead of falling
 *    back to the near-black panel colour.
 *
 * heatRGB lives inside the LEGACY_HUB_RUNTIME string (the ported
 * preview script), so the test extracts the function from the shipped
 * string and evaluates it — the pin is on the real code, not a copy.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { LEGACY_HUB_RUNTIME } from "../../client/src/pages/legacy-hub-runtime";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const LEGACY_CSS = () => read("client/src/pages/legacy-hub.css");

/** The heatRGB function as shipped, pulled out of the runtime string. */
function shippedHeatRGB(): (c: number, mx: number) => [number, number, number] {
  const m = LEGACY_HUB_RUNTIME.match(/function heatRGB\(c,mx\)\{([\s\S]*?)\}\nfunction heatColor/);
  expect(m, "heatRGB must exist in LEGACY_HUB_RUNTIME").not.toBeNull();
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return new Function("c", "mx", m![1]) as (c: number, mx: number) => [number, number, number];
}

const lum = (rgb: [number, number, number]) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;

// The treemap counts (ALL FORMATS, 1,677 total): Athletics 357,
// Shooting 237, Wrestling 193, Weightlifting 154, Boxing 125,
// Para athletics 106, Badminton 48, Hockey 44, Tennis 39,
// Archery 36, Table tennis 29, Other 34 sports · 309.
const TREEMAP_COUNTS = [357, 309, 237, 193, 154, 125, 106, 48, 44, 39, 36, 29];

describe("v1.4.89 droughts colour scale — darker means more", () => {
  it("heatRGB is the only colour function and is monotonic dark-to-light", () => {
    const heatRGB = shippedHeatRGB();
    const mx = 357;
    // Darkest at the max, lightest at the smallest count.
    expect(heatRGB(357, mx)).toEqual([38, 48, 102]); // dark navy #263066
    expect(heatRGB(29, mx)).toEqual([255, 197, 117]); // palest of the treemap
    // Luminance strictly decreases as the count rises: a larger count
    // is never lighter than a smaller count.
    const lums = TREEMAP_COUNTS.map((c) => lum(heatRGB(c, mx)));
    for (let i = 1; i < lums.length; i++) {
      expect(lums[i]).toBeGreaterThan(lums[i - 1]);
    }
    // The mid stop is the saffron orange.
    expect(heatRGB(129, mx)[0]).toBeGreaterThan(200); // red channel of the orange band
  });

  it("the scale is clamped: a count above the max never extrapolates", () => {
    const heatRGB = shippedHeatRGB();
    // At 390px the "Other" tile is 736 against a 357 max. Without the
    // clamp the lerp extrapolated to bright blue rgb(0,0,158).
    expect(heatRGB(736, 357)).toEqual(heatRGB(357, 357));
    expect(heatRGB(736, 357)).toEqual([38, 48, 102]);
    expect(heatRGB(1000, 357)).toEqual([38, 48, 102]);
  });

  it("the heatmap max cell is the darkest navy", () => {
    const heatRGB = shippedHeatRGB();
    // Para athletics · 2020s — 96 medals is the heatmap's max cell.
    expect(heatRGB(96, 96)).toEqual([38, 48, 102]);
    expect(lum(heatRGB(96, 96))).toBeLessThan(lum(heatRGB(2, 96))); // e.g. Athletics 1900s (2)
  });

  it("the legend gradient runs light (Fewer) to dark (More)", () => {
    const css = LEGACY_CSS();
    const m = css.match(/\.legacy-hub \.legend \.hscale\{[^}]*background:linear-gradient\(90deg,([^)]+)\)/);
    expect(m, "the .hscale legend gradient must exist").not.toBeNull();
    const stops = m![1].split(",").map((s) => s.trim());
    expect(stops).toEqual(["#ffedb0", "#ff9933", "#263066"]);
  });

  it("the heatmap max-cell label reads 'Darkest cell'", () => {
    expect(LEGACY_HUB_RUNTIME).toContain("Darkest cell:");
    expect(LEGACY_HUB_RUNTIME).not.toContain("Brightest cell");
  });

  it("the 'Other' treemap tile carries an inline background in the scale", () => {
    const i = LEGACY_HUB_RUNTIME.indexOf('mos-tile other"');
    expect(i, "the Other tile must exist in mosaic()").toBeGreaterThan(-1);
    const tile = LEGACY_HUB_RUNTIME.slice(i, i + 420);
    expect(tile).toContain("background:${heatColor(r.n,mx)};color:${heatText(r.n,mx)}");
  });

  it("no totals or figures changed with the colour fix", () => {
    // The treemap still totals 1,677 (body copy) and the three-Games
    // total stays 1,507 (runtime copy). Only colours changed.
    const body = read("client/src/pages/legacy-hub-body.ts");
    expect(body).toContain("1,677");
    expect(LEGACY_HUB_RUNTIME).toContain("1,507");
  });
});
