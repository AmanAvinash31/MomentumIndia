/**
 * v1.4.35 — /legacy rebuilt from the approved Redesign 1 revised preview
 * (entry-i-redesign-1-revised.html, 17 Nov 2026 22:42 SGT — the file Aman
 * iterated on: full-bleed flag hero, glassy hexagon orbit with real photos,
 * defining moments, 138 champions, sport-wise medals, 155 near misses,
 * "And the Quest Continues"). The old storyboard hub (v1.3.68) is replaced
 * in full: its body, runtime and CSS are gone, the chart zoom with it.
 *
 * What is pinned:
 * - The vendored body is the preview's content: flag hero with the
 *   "DREAMS. EFFORT. GLORY." headline, the hexagon orbit (TOTAL MEDALS,
 *   Olympics / Asian Games / Commonwealth Games), Defining Moments,
 *   Athlete Explorer, Near Misses, "And the Quest Continues". The preview's
 *   own <nav> and <footer> are NOT vendored (the site Header/Footer wrap
 *   the page); the hidden .orbit div is gone with the honeycomb.
 * - The vendored data (D in the runtime) sums to 41 Olympic + 863 Asian
 *   + 602 Commonwealth = 1,506; 138 champions; 157 near-miss rows;
 *   37 sports; 13 defining-moment frames; Para 60. (v1.4.158: the
 *   edition sums moved 864 -> 863 / 1,507 -> 1,506 with the Hangzhou
 *   bronze correction 41 -> 40; the PUBLISHED totals stay 864 / 1,507 —
 *   pinned in v1-4-158.)
 *   The edition-table gold/silver/bronze split is 429 / 483 / 594 — the
 *   file's own numbers (the roster says 482 / 596; the one-silver,
 *   two-bronze difference is the open Asian 864-vs-863 / CWG 602-vs-603
 *   flag, not a port error).
 * - The CSS is scoped under .legacy-hub (no unscoped body/:root rule),
 *   carries the four real Wikimedia photos (flag hero + Eiffel, Hangzhou,
 *   Olympic Stadium hexagons), the muted border colours and lh- keyframes,
 *   and every border declaration carries !important (the shell's global
 *   `border-color: transparent !important` would otherwise strip them).
 * - The runtime is host-scoped (no document.querySelector) with a
 *   once-only Escape-key listener; the component no longer imports the
 *   zoom and legacy-hub-zoom.ts is deleted.
 * - The /legacy route, the desktop nav Legacy link and the SEO entry
 *   still exist; the SEO description now describes the new page
 *   (hexagon orbit, no "storyboards").
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { LEGACY_HUB_BODY } from "@/pages/legacy-hub-body";
import { LEGACY_HUB_RUNTIME } from "@/pages/legacy-hub-runtime";
import { seoFor } from "@/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

function extractData(runtime: string) {
  const start = runtime.indexOf("const D=");
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let i = start + "const D=".length;
  for (; i < runtime.length; i++) {
    if (runtime[i] === "{") depth++;
    else if (runtime[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  return JSON.parse(runtime.slice(start + "const D=".length, i + 1));
}

describe("v1.4.35 /legacy from the Redesign 1 revised preview", () => {
  it("vendors the preview content, without its own nav/footer or the orbit", () => {
    for (const marker of [
      "Dreams. Effort.",
      "TOTAL MEDALS",
      "Olympics",
      "Asian Games",
      "Commonwealth<br>Games",
      "Defining Moments",
      "Athlete Explorer",
      "Near Misses",
      "And the Quest Continues",
      'id="stage"',
      'id="top"',
      'id="ov"',
    ])
      expect(LEGACY_HUB_BODY).toContain(marker);
    expect(LEGACY_HUB_BODY).not.toContain("<nav>");
    expect(LEGACY_HUB_BODY).not.toContain("<footer");
    expect(LEGACY_HUB_BODY).not.toContain("orbit");
    expect(LEGACY_HUB_BODY).not.toContain("totop");
  });

  it("vendors data summing to the verified totals", () => {
    const D = extractData(LEGACY_HUB_RUNTIME);
    const sum = (rows: number[][]) =>
      rows.reduce(
        (a, e) => [a[0] + e[1], a[1] + e[2], a[2] + e[3]],
        [0, 0, 0],
      );
    const oly = sum(D.ED.oly);
    const asi = sum(D.ED.asi);
    const cwg = sum(D.ED.cwg);
    expect(oly[0] + oly[1] + oly[2]).toBe(41);
    expect(asi[0] + asi[1] + asi[2]).toBe(863);
    expect(cwg[0] + cwg[1] + cwg[2]).toBe(602);
    expect(oly[0] + oly[1] + oly[2] + asi[0] + asi[1] + asi[2] + cwg[0] + cwg[1] + cwg[2]).toBe(1506);
    // Edition-table G/S/B split (the file's own numbers; see header note).
    expect(oly[0] + asi[0] + cwg[0]).toBe(429);
    expect(oly[1] + asi[1] + cwg[1]).toBe(483);
    expect(oly[2] + asi[2] + cwg[2]).toBe(594);
    expect(D.CH.length).toBe(138);
    expect(D.NM.length).toBe(157);
    expect(D.SP.length).toBe(37);
    expect(D.SP.reduce((a: number, s: { n: number }) => a + s.n, 0)).toBe(1490);
    expect(D.FR.length).toBe(13);
    expect(D.PARA).toBe(60);
    // Spot rows: Glasgow 2026 (13/17/9 = 39), Aichi-Nagoya 2026 (21/27/37 = 85),
    // Delhi 2010 (38/27/36 = 101), Tokyo 2020 (1/2/4 = 7).
    expect(D.ED.cwg.at(-1)).toEqual([2026, 13, 17, 9]);
    expect(D.ED.asi.at(-1)).toEqual([2026, 21, 27, 37]);
    expect(D.ED.cwg).toContainEqual([2010, 38, 27, 36]);
    expect(D.ED.oly).toContainEqual([2020, 1, 2, 4]);
  });

  it("scopes the CSS under .legacy-hub with real photos and !important borders", () => {
    const css = read("client/src/pages/legacy-hub.css");
    expect(css).toContain(".legacy-hub .hero");
    expect(css).toContain(".legacy-hub .stage");
    expect(css).not.toMatch(/(^|\n):root\s*\{/);
    expect(css).not.toMatch(/(^|\n)body\s*\{/);
    for (const url of [
      "The_waving_Indian_flag.jpg",
      "Eiffel_Tower_and_Pont_Alexandre_III_at_night.jpg",
      "Hangzhou_Skyline_against_the_West_Lake.png",
      "Olympic_Stadium_%287724386874%29.jpg",
    ])
      expect(css).toContain(url);
    for (const colour of ["#eda25f", "#82b4e6", "#7fc7a2"])
      expect(css).toContain(colour);
    expect(css).toContain("@keyframes lh-pulse");
    expect(css).toContain("@keyframes lh-bob");
    expect(css).not.toContain("@keyframes spin");
    for (const m of css.matchAll(/([a-z-]+)\s*:([^;{}]*)/g)) {
      if (/^(border|border-(top|right|bottom|left|color|width|style)|border-(top|right|bottom|left)-(color|width|style))$/.test(m[1].trim()))
        expect(m[2]).toContain("!important");
    }
  });

  it("scopes the runtime to the host with a once-only Escape listener", () => {
    expect(LEGACY_HUB_RUNTIME).toContain("document.currentScript.parentNode");
    expect(LEGACY_HUB_RUNTIME).not.toContain("document.querySelector");
    expect(LEGACY_HUB_RUNTIME).not.toContain("document.querySelectorAll");
    expect(LEGACY_HUB_RUNTIME).toContain("__lhKeyBound");
    expect(LEGACY_HUB_RUNTIME).toContain("__lhHide");
  });

  it("drops the old storyboard hub and its chart zoom", () => {
    const tsx = read("client/src/pages/legacy-hub.tsx");
    expect(tsx).not.toContain("LEGACY_HUB_ZOOM");
    expect(tsx).not.toContain("totop");
    expect(tsx).toContain("LEGACY_HUB_BODY");
    expect(tsx).toContain("LEGACY_HUB_RUNTIME");
    expect(fs.existsSync(path.resolve(ROOT, "client/src/pages/legacy-hub-zoom.ts"))).toBe(false);
    expect(LEGACY_HUB_BODY).not.toContain("storyboard");
    expect(LEGACY_HUB_RUNTIME).not.toContain("storyboard");
  });

  it("keeps the /legacy route, nav link and SEO, with the new description", () => {
    expect(read("client/src/App.tsx")).toContain('<Route path="/legacy" component={LegacyHub} />');
    expect(read("client/src/components/site.tsx")).toContain('data-testid="nav-legacy"');
    const seo = seoFor("/legacy");
    expect(seo.title).toContain("1,507 medals");
    expect(seo.description).toContain("hexagon orbit");
    expect(seo.description).toContain("138 champions");
    expect(seo.description).not.toContain("storyboard");
  });
});
