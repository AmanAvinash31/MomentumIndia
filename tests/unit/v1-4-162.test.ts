/**
 * Patch v1.4.162 (on v1.4.161) — both 2026 Games pages rebuilt on
 * Aman's chosen Claude design.
 *
 * SUPERSEDED IN STRUCTURE by v1.4.167: the Claude design's 7
 * numbered sections, orb hero, dot field, benchmark, focus cards
 * and gold/silver/bronze lists were replaced in full by the
 * "Defining Days" port (see tests/unit/v1-4-167.test.ts). The
 * structure asserts that pinned them are removed here; what stays
 * pinned is the durable contract that survived the replacement:
 *  - same routes (nested URLs, no redirect collision);
 *  - the design's own sticky header is NOT ported (the site Header
 *    provides the chrome); the footer is a .pagefoot div, not a
 *    <footer> element; the "not independently re-verified"
 *    disclaimer never appears; the real sources lines do;
 *  - forbidden figures stay absent (864 / 1,507 / 1,662; 107 / 61
 *    as medal totals — the only "107" is the honest trend-note
 *    wording "one outlet lists 107", the only "61" the honest
 *    corrected-basis note "not 61" in the Glasgow sources line);
 *  - no withdrawals panel (Tulika / Dilbag / Arun appear nowhere);
 *  - fonts self-hosted woff2, no Google Fonts hotlink;
 *  - body classes keep their names and take the #070b12 tone.
 *
 * The 162 verify-or-drop items: trap 28 and 34 survive in the
 * Records section and weightlifting's Hangzhou [0,0,0] split
 * survives in the trend table; Aman Sehrawat's "beat the world
 * champion 11-7" detail left with the old golds list (the design
 * carries no golds section) and is no longer pinned.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SHELL = () => read("client/src/pages/games-2026.tsx");
const PAGE = () => read("client/src/pages/games-2026-defining-days.tsx");
const DATA = () => read("client/src/data/games-2026-defining-days.ts");
const CSS = () => read("client/src/pages/games-2026-defining-days.css");
const APP = () => read("client/src/App.tsx");
const SEO = () => read("client/src/lib/seo.ts");

/** Page + data source after the file header comments (which name the
 *  forbidden totals to document the rule — the rendered content
 *  must not). */
const SRC = () => PAGE().slice(PAGE().indexOf('import { useEffect'));
const DATASRC = () => DATA().slice(DATA().indexOf("export type MedalKind"));

describe("v1.4.162 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.162 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.162 (on v1.4.161)");
    expect(notes).toContain("# PATCH NOTES — v1.4.161 (on v1.4.160)");
    expect(notes).toContain("# PATCH NOTES — v1.4.158 (on v1.4.157)");
  });
});

describe("v1.4.162 — routes unchanged: nested URLs, no redirect collision", () => {
  it("both pages are lazy-routed on their nested paths", () => {
    const app = APP();
    expect(app).toContain('"/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('"/games/commonwealth-games/glasgow-2026"');
    expect(app).toContain("import(\"@/pages/games-2026\")");
    expect(app).toContain("AsianGames2026");
    expect(app).toContain("CommonwealthGames2026");
    expect(SHELL()).toContain(
      'export { AsianGames2026, CommonwealthGames2026 } from "./games-2026-defining-days";',
    );
  });

  it("the short paths still 301-redirect to the medals pages", () => {
    const seo = SEO();
    expect(seo).toContain('["/games/asian-games-2026", "/medals/asian-games"]');
    expect(seo).toContain('["/games/glasgow-2026", "/medals/commonwealth"]');
  });
});

describe("v1.4.162 — design header NOT ported; footer is a .pagefoot div", () => {
  it("no standalone header chrome; footer is a .pagefoot div, not a <footer>", () => {
    const src = SRC();
    expect(src).not.toContain("className=\"site-header\"");
    expect(src).not.toContain("className=\"brand\"");
    expect(src).not.toContain("edition-pill");
    expect(src).not.toContain("<footer");
    expect(src).toContain('className="pagefoot"');
    expect(src).toContain("MOMENTUM INDIA · THE SPORTING STORY, IN FULL.");
  });

  it("the design's unverified disclaimer never appears; real sources lines do", () => {
    const src = SRC();
    expect(src).not.toContain("have not been independently re-verified");
    expect(src).not.toContain("in this design pass");
    const data = DATASRC();
    // v1.4.167: the sources lines are the design's own — Aichi's
    // published-results-tables line and Glasgow's Organising Company
    // line. The old "PIB fact sheet" line died with the 162 page.
    expect(data).toContain("Medal results, events, dates and athlete names come from published results tables");
    expect(data).toContain("Glasgow 2026 Organising Company via Scottish Cycling");
  });
});

describe("v1.4.162 — forbidden figures: none in the built pages", () => {
  it("no 864 / 1,507 / 1,662, no 107 / 61 as medal totals", () => {
    for (const src of [SRC(), DATASRC()]) {
      expect(src).not.toContain("864");
      expect(src).not.toContain("1,507");
      expect(src).not.toContain("1,662");
      expect(src).not.toContain("107 medals");
      expect(src).not.toContain("61 medals");
      expect(src).not.toContain("107-medal");
      expect(src).not.toContain("41 bronze");
    }
    // The only "107" is the honest trend-note wording; the only "61"
    // is the honest corrected-basis note in the Glasgow sources line.
    expect((SRC().match(/107/g) || []).length).toBe(1);
    expect(SRC()).toContain('outlet lists {data.page === "aichi" ? "107" : "61"}');
    expect(DATASRC()).toContain("Birmingham 60 (21/16/23), not 61");
    expect(DATASRC()).toContain("CGF tribunal 21 Jul 2023");
  });

  it("no withdrawals panel: Tulika / Dilbag / Arun appear nowhere in the pages", () => {
    for (const src of [SRC(), DATASRC()]) {
      expect(src).not.toContain("Tulika Maan");
      expect(src).not.toContain("Dilbag Singh");
      expect(src).not.toContain("Arun Kumar");
      expect(src).not.toContain("Moe Kiyooka"); // no silver medallists named in the design
    }
  });
});

describe("v1.4.162 — verify-or-drop items that survive the replacement", () => {
  it("trap records 28 and 34 in Records; weightlifting Hangzhou [0,0,0] in the trend table", () => {
    const data = DATASRC();
    expect(data).toContain('name: "Neeru Dhanda", note: "Women’s trap final · gold · 29 Sep.');
    expect(data).toContain('value: "28"');
    expect(data).toContain('name: "Kynan Chenai and Neeru Dhanda", note: "Mixed trap team final · gold · 30 Sep"');
    expect(data).toContain('value: "34"');
    expect(data).toContain(
      '{ name: "Weightlifting", g: 0, s: 1, b: 0, prev: [0, 0, 0], prevTotal: 0 }',
    );
  });
});

describe("v1.4.162 — fonts self-hosted, body tone #070b12", () => {
  it("Barlow + Barlow Condensed are self-hosted woff2 — no Google Fonts hotlink", () => {
    const fonts = read("client/src/fonts.css");
    expect(fonts).toContain("font-family: 'Barlow'");
    expect(fonts).toContain("font-family: 'Barlow Condensed'");
    expect(fonts).toContain("url('/fonts/barlow-400.woff2')");
    expect(fonts).toContain("url('/fonts/barlow-condensed-700.woff2')");
    expect(CSS()).not.toContain("fonts.googleapis.com");
    expect(CSS()).not.toContain("fonts.gstatic.com");
    expect(PAGE()).not.toContain("fonts.googleapis.com");
    for (const f of ["barlow-400.woff2", "barlow-condensed-700.woff2"]) {
      const p = path.join(ROOT, "client/public/fonts", f);
      expect(fs.existsSync(p)).toBe(true);
      expect(fs.statSync(p).size).toBeGreaterThan(10000);
    }
  });

  it("body classes keep their names but take the design tone #070b12", () => {
    const data = DATASRC();
    expect(data).toContain('bodyClass: "games-asian-2026-page"');
    expect(data).toContain('bodyClass: "games-glasgow-2026-page"');
    const css = CSS();
    expect(css).toContain("body.games-asian-2026-page");
    expect(css).toContain("body.games-glasgow-2026-page");
    expect(css).toContain("background-color: #070b12");
    expect(css).not.toContain("background-color: #04091a");
    expect(css).not.toContain("background-color: #070c24");
  });

  it("headings render Barlow Condensed, not the site's global serif (Clash Display)", () => {
    const css = CSS();
    expect(css).toContain('.dd h1, .dd h2, .dd h3 { font-family: "Barlow Condensed", Barlow, sans-serif; }');
  });
});
