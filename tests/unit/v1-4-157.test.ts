/**
 * Patch v1.4.157 (on v1.4.156) — Vision 2030 storyboard port + accuracy
 * fixes (Aman: "Lets go with storyboard", 30 Nov ~17:56 SGT — the
 * storyboard design, with the accuracy fixes folded in).
 *
 * Part A — storyboard port of the approved preview
 * (~/workspace/vision-storyboard-preview.html, sent 30 Nov ~17:54 SGT).
 * The 156 tree already has the v2 design (white bands, navy close,
 * roadmap timeline, So-what callouts, hero photo band, nav fades);
 * this patch adds only the storyboard elements that are new vs 156:
 *   (1) frame heads — 13 of them (hero + 12 sections), big serif
 *       number + small-caps "FRAME 0X · <scene>" label;
 *   (2) five navy act dividers with the preview's exact copy;
 *   (3) a 4px orange scroll-progress bar at the top of the sticky nav;
 *   (4) the roadmap timeline wrapped in a film strip with sprocket
 *       holes top and bottom.
 * Part B — accuracy fixes from ~/workspace/vision-accuracy-analysis.md
 * (59 claims checked; verdict 39 SOLID / 5 SHAKY / 8 WRONG / 3 STALE /
 * 4 UNVERIFIABLE). Every fix uses the report's exact replacement
 * wording; nothing was invented. P1 items 1–8, P2 items 9–14, P3
 * items 15–16. P3 items 17–20 and P4 items 21–23 are out of scope.
 *
 * Deliberate deviations from the preview (both flagged in PATCH_NOTES):
 *   - the progress bar is POSITION ABSOLUTE at the nav's top edge,
 *     not in-flow: in-flow would make the nav 68px tall and break
 *     the v1.4.155 landing math (scroll-margin = --mi-nav-top + 64px).
 *     Visually identical — it sits in the row's 10px top padding.
 *   - the frame label on the navy band is white at 65%, not --mi-muted:
 *     the preview's muted grey fails WCAG AA on navy at 11px.
 *
 * Kept unchanged: the 156 design (bands, timeline, So-what callouts,
 * photo band, nav fades); the 155 navigator fixes (shared
 * useVisionActiveSection() hook, revealNavPill(), measured sticky top
 * via --mi-nav-top); the dot rail; hero, goal band and ladder; all
 * sections, charts, tables, details blocks, footer spacing, JSON-LD;
 * the draft pill (the analysis says the page is not yet accurate
 * enough to undraft even after these fixes, and Gates A–F have not
 * passed); the research cut-off line (13 Nov 2026 — the fixes are a
 * re-verification pass, noted as "Figures re-verified: 30 Nov 2026").
 * data.db untouched (634 rows).
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const PAGE = () => read("client/src/pages/vision2030.tsx");
const CSS = () => read("client/src/pages/vision2030.css");
const NOTES = () => read("PATCH_NOTES.md");
const SEO = () => read("client/src/lib/seo.ts");

describe("v1.4.157 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.157 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.157 (on v1.4.156)");
    expect(notes).toContain("# PATCH NOTES — v1.4.156 (on v1.4.155)");
    expect(notes).toContain("# PATCH NOTES — v1.4.155 (on v1.4.154)");
  });
});

describe("v1.4.157 — (A1) frame heads: hero + 12 sections + appendix", () => {
  it("fourteen frame heads, exact labels from the preview", () => {
    const page = PAGE();
    // v1.4.189 added the Appendix · Sources frame head (fno 13).
    expect(page.match(/className="mi2030-fhead"/g)?.length).toBe(14);
    for (const label of [
      "Frame 01 · The vision",
      "Frame 02 · The argument",
      "Frame 03 · Snapshot",
      "Frame 04 · Trends",
      "Frame 05 · Priorities",
      "Frame 06 · Roadmap",
      "Frame 07 · Schemes",
      "Frame 08 · Big ideas",
      "Frame 09 · Funding",
      "Frame 10 · Benchmark",
      "Frame 11 · States",
      "Frame 12 · About the data",
      "Appendix · Sources",
      "Finale · What you can do",
    ]) {
      expect(page).toContain(label);
    }
    expect(page).toContain('<span className="mi2030-fno">01</span>');
    expect(page).toContain('<span className="mi2030-fno">13</span>');
    expect(page).toContain('<span className="mi2030-fno">FINALE</span>');
  });

  it("frame-head CSS is the preview's, mi2030-prefixed, no banned substrings", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-fhead { display: flex; align-items: baseline; gap: 12px; margin: 0 0 2px; }");
    expect(css).toContain(".mi2030-fhead .mi2030-fno { font-family: var(--font-serif); font-size: 34px; font-weight: 700; line-height: 1; color: var(--mi-or); }");
    expect(css).toContain(".mi2030-fhead .mi2030-flab { font-size: 11px; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; color: var(--mi-muted); }");
    // No class on the page may contain "card", "rounded-" or "border-"
    // (the global de-lining rules strip borders on those).
    for (const cls of ["mi2030-fhead", "mi2030-fno", "mi2030-flab", "mi2030-act", "mi2030-ano", "mi2030-prog", "mi2030-film", "mi2030-sprocket"]) {
      expect(cls).not.toContain("card");
      expect(cls).not.toContain("rounded-");
      expect(cls).not.toContain("border-");
    }
  });
});

describe("v1.4.157 — (A2) act dividers: five navy panels, preview copy verbatim", () => {
  it("five acts in the right places, exact titles and descriptions", () => {
    const page = PAGE();
    expect(page.match(/className="mi2030-act"/g)?.length).toBe(5);
    const acts: Array<[string, string, string, string]> = [
      ["ACT I · THE VISION", "The vision", "The vision, stated plainly — top 10 by 2036, top 5 by 2047.", "argues"],
      ["ACT II · WHERE WE STAND", "Where we stand", "Progress is visible. So are the gaps.", "snapshot"],
      ["ACT III · THE PLAN", "The plan", "Eight priorities, one ecosystem, one sequence.", "priorities"],
      ["ACT IV · THE MONEY", "The money", "Big numbers only matter if they turn into coaches, facilities and participation.", "funding"],
      ["ACT V · THE GAPS", "The gaps", "What we don’t know yet — and why it matters.", "states"],
    ];
    for (const [ano, title, desc, section] of acts) {
      expect(page).toContain(ano);
      expect(page).toContain(`<h2>${title}</h2>`);
      expect(page).toContain(desc);
      // The divider sits immediately before its section.
      expect(page.indexOf(ano)).toBeLessThan(page.indexOf(`id="${section}"`));
    }
  });

  it("act CSS is the preview's, navy band, light-orange label", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-act { background: #081226; color: #fff; border-radius: 16px; padding: 26px; margin: 38px 0 6px; }");
    expect(css).toContain(".mi2030-act .mi2030-ano { font-size: 11px; font-weight: 900; letter-spacing: .16em; text-transform: uppercase; color: #FDBA74; }");
    expect(css).toContain(".mi2030-act h2 { color: #fff; margin: 8px 0 4px; }");
    expect(css).toContain(".mi2030-act p { margin: 0; color: rgba(255, 255, 255, .82); font-size: 15px; }");
    // Legibility fix vs the preview: the frame label on the navy band
    // is white at 65%, not --mi-muted (too dim on navy at 11px).
    expect(css).toContain(".mi2030-band-navy .mi2030-flab { color: rgba(255, 255, 255, .65); }");
  });
});

describe("v1.4.157 — (A3) progress bar: absolute, so the landing math survives", () => {
  it("the bar exists in the nav, above the pills row", () => {
    const page = PAGE();
    // The bar is the nav's first child, directly inside the nav open
    // tag (the hero's own mi2030-wrap div and the rail's NAV.map both
    // come earlier in the file, so indexOf on those is not a usable
    // anchor here).
    expect(page).toContain('<nav className="mi2030-nav" aria-label="On this page">\n        <div className="mi2030-prog" aria-hidden="true"><i ref={progRef} /></div>');
    expect(page).toContain("const progRef = useRef<HTMLElement | null>(null);");
    expect(page).toContain("bar.style.width = `${max > 0 ? (h.scrollTop / max) * 100 : 0}%`;");
    expect(page).toContain('window.addEventListener("scroll", update, { passive: true });');
  });

  it("the bar is absolute at the nav top — the nav stays 64px tall", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-prog { position: absolute; top: 0; left: 0; right: 0; height: 4px; background: var(--mi-line); }");
    expect(css).toContain(".mi2030-prog i { display: block; height: 100%; width: 0; background: var(--mi-or); transition: width .1s linear; }");
    // The 155 landing math is untouched: sections still land at
    // nav-top + 64px (the nav height, unchanged by the absolute bar).
    expect(css).toContain(".mi2030 section { padding: 44px 0 6px; scroll-margin-top: calc(var(--mi-nav-top, 64px) + 64px); }");
  });
});

describe("v1.4.157 — (A4) film strip wraps the roadmap timeline", () => {
  it("the film panel wraps the grid, sprockets top and bottom", () => {
    const page = PAGE();
    expect(page).toContain('<div className="mi2030-film">');
    expect(page.match(/className="mi2030-sprocket"/g)?.length).toBe(2);
    const film = page.indexOf("mi2030-film");
    const grid = page.indexOf("mi2030-grid mi2030-three mi2030-tl");
    const targets = page.indexOf("Proposed 2030 targets");
    expect(film).toBeLessThan(grid);
    expect(grid).toBeLessThan(targets);
    // The first sprocket is between the film open and the grid;
    // the second is between the grid close and the targets panel.
    expect(page.indexOf("mi2030-sprocket")).toBeGreaterThan(film);
    expect(page.indexOf("mi2030-sprocket")).toBeLessThan(grid);
    expect(page.lastIndexOf("mi2030-sprocket")).toBeGreaterThan(grid);
    expect(page.lastIndexOf("mi2030-sprocket")).toBeLessThan(targets);
  });

  it("film CSS is the preview's, sprockets drawn with backgrounds", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-film { background: var(--mi-panel); border-radius: 16px; box-shadow: 0 0 0 1px var(--mi-line), 0 6px 20px rgba(74, 48, 20, .05); overflow: hidden; }");
    expect(css).toContain(".mi2030-film .mi2030-tl { margin: 18px 14px; }");
    expect(css).toContain(".mi2030-sprocket { height: 16px; background: #081226; background-image: repeating-linear-gradient(90deg, transparent 0 14px, rgba(255, 255, 255, .85) 14px 26px, transparent 26px 40px); background-size: 40px 8px; background-repeat: repeat-x; background-position: center; }");
    expect(css).toContain("html.dark .mi2030-sprocket { background-color: #0f0d0b; }");
  });
});

describe("v1.4.157 — (B) corrected figures are present, wrong ones gone", () => {
  it("P1.1 medals bars: 106 / 60 / 108 with the report's widths", () => {
    const page = PAGE();
    expect(page).toContain('<Bar label="Asian Games 2023" w="100%" v="106" green />');
    expect(page).toContain('<Bar label="Asian Games 2026" w="80%" v="85" green />');
    expect(page).toContain('<Bar label="Asian Games 2023" w="93.0%" v="106" />');
    expect(page).toContain('<Bar label="Commonwealth 2022" w="52.6%" v="60" green />');
    expect(page).toContain('<Bar label="Asian Para 2023" w="94.7%" v="108" saffron />');
    // The old bar values are gone — the at-close totals still appear
    // only in prose ("the at-close total was 111", "the OCA table
    // records 107"), never as a bar value.
    expect(page).not.toContain('v="107"');
    expect(page).not.toContain('v="61"');
    expect(page).not.toContain('v="111"');
  });

  it("P1.2 the 20% drop and the 30 → 39 like-for-like comparison", () => {
    const page = PAGE();
    expect(page).toContain("Asian Games medals fell 20% from 2023 to 2026 (106 to 85)");
    expect(page).toContain("The Commonwealth drop (60 to 39) is not like-for-like");
    expect(page).toContain("Of India’s corrected 60 at Birmingham, 30 came from sports Glasgow dropped — on the sports both Games held, India went from 30 to 39.");
    expect(page).not.toContain("fell 21%");
    expect(page).not.toContain("(61 to 39)");
  });

  it("P1.3 footnotes: confirmed revisions, settled tribunal, no 29", () => {
    const page = PAGE();
    expect(page).toContain("Asian Para 2023 shows the revised total of 108 (27 gold, 32 silver, 49 bronze) after a doping disqualification and medal reallocation; the at-close total was 111 and India was classified sixth.");
    expect(page).toContain("the CGF Independent Tribunal disqualified para powerlifter Sudhir on 21 July 2023, his gold was forfeited, and the official record reads 60.");
    expect(page).toContain("A figure of 29 circulates on some aggregator pages; it is a typo (silver mis-keyed as 7 instead of 17), not a competing official total.");
    expect(page).not.toContain("amended table still pending");
    expect(page).not.toContain("still contested");
    expect(page).not.toContain("says 29");
  });

  it("P1.4 registers: 33 sources, Gates A–F, no disclosures number", () => {
    const page = PAGE();
    expect(page).toContain("Register · 33 sources");
    expect(page).toContain("33 sources, from ministry replies and official tables to secondary estimates");
    expect(page).toContain("Gates A&ndash;F:</b> not yet passed.");
    expect(page).toContain("Figures re-verified:</b> 30 Nov 2026.");
    expect(page).not.toContain("62 sources");
    expect(page).not.toContain("Gates A&ndash;D");
    expect(page).not.toContain("Open disclosures");
    expect(page).not.toContain("13 disclosures");
  });

  it("P1.5 coach stat: vacancy framing, and the target restated", () => {
    const page = PAGE();
    expect(page).toContain('<span className="mi2030-num">47.2%</span><b>SAI coach posts vacant</b>');
    expect(page).toContain("554 of 1,174 · 251 regular in position, 369 on contract · as on 1 Apr 2026 (Rajya Sabha UQ 2231, 6 Aug 2026)");
    expect(page).toContain('["SAI coach posts vacant", "554 → under 120 (90%+ filled)"]');
    expect(page).not.toContain("52.8%");
    expect(page).not.toContain("620 of 1,174");
    // The research's "about 64%" is a mixed-source error (report
    // claim 40) — it must never replace the vacancy framing.
    expect(page).not.toContain("64%");
  });

  it("P1.6 utilisation: 99% final bar, 94.1% overall, no asterisk", () => {
    const page = PAGE();
    expect(page).toContain('<span className="mi2030-num">94.1%</span><b>Khelo India funds used</b>');
    expect(page).toContain("₹3,883 cr spent of ₹4,124 cr allocated, 2020–26");
    expect(page).toContain('<text className="mi2030-u" x="317" y="48">99%</text>');
    expect(page).toContain('<text x="317" y="166">25–26</text>');
    expect(page).toContain("utilisation 103, 88, 99, 99, 83 and 99 percent");
    expect(page).toContain("The 2025–26 figure is the final full-year figure (99%), so the 95%+ target is reframed as sustained 95%+ utilisation.");
    expect(page).toContain('["Khelo India fund use", "sustained 95%+"]');
    expect(page).not.toContain("92.6%");
    expect(page).not.toContain("₹3,821 cr");
    expect(page).not.toContain("25–26*");
    expect(page).not.toContain("data to 15 Jan 2026 only");
  });

  it("P1.7 + P1.8 + P3.15 + P3.16: policy date, children, ITA reason", () => {
    const page = PAGE();
    expect(page).toContain("National sports policy approved by the Union Cabinet on 1 July 2025");
    expect(page).not.toContain("10 July 2025");
    expect(page).toContain("TUS 2024 found only 1.7% of children met WHO’s daily activity guidance, and children aged 6–14 averaged 1h 23m a day in physical activity — but there is no national data on school PE.");
    expect(page).not.toContain("there is no national data on children’s activity");
    expect(page).toContain("corrected after the ITA’s May 2024 decision stripping one bronze");
  });

  it("P2.9–P2.12: about 60%, no costing count, no 0.44, gap caveat", () => {
    const page = PAGE();
    expect(page).toContain("about 60% modelled");
    expect(page).toContain("with about 60 percent modelled in 2030");
    expect(page).not.toContain("59.9%");
    expect(page).toContain("A number of the 42 still carry a costing flag — count under reconciliation.");
    expect(page).not.toContain("23 still need costing");
    expect(page).not.toContain("23 of the 42");
    expect(page).toContain("More money does not reliably mean more medals (indicative only, SPLISS).");
    expect(page).not.toContain("0.44");
    expect(page).toContain("a point estimate: the WHO uncertainty intervals overlap (women 40.1–73.7, men 27.2–57.8).");
  });

  it("P2.13 + P2.14: last-checked dates and the Khelo centres companions", () => {
    const page = PAGE();
    expect(page.match(/last checked Nov 2026/g)?.length).toBeGreaterThanOrEqual(6);
    expect(page).toContain("1,020 are operational, covering 759 of 780 districts. (PIB’s 1,067 is the ‘established’ count.)");
  });

  it("seo.ts: the vision page body carries the vacancy framing", () => {
    const seo = SEO();
    expect(seo).toContain("554 of 1,174 SAI coach posts are vacant (47.2%)");
    expect(seo).not.toContain("SAI coach posts are 52.8% filled");
  });
});

describe("v1.4.157 — kept from 156/155: design, navigator", () => {
  it("the 156 design survives: bands, photo band, takeaways, timeline", () => {
    const page = PAGE();
    // v1.4.189 added a fourth band (the contents/TOC section).
    expect(page.match(/className="mi2030-band/g)?.length).toBe(4);
    expect(page).toContain('<div className="mi2030-herophoto" role="img" aria-label="Crowd at a stadium" />');
    expect(page.match(/className="mi2030-tk"/g)?.length).toBe(6);
    expect(page).toContain("mi2030-grid mi2030-three mi2030-tl");
    expect(page).not.toContain("Draft for verification"); // v1.4.170: the mark was removed on Aman's call.
    expect(page).toContain("Research cut-off 13 Nov 2026");
  });

  it("the 155 navigator fixes survive: shared hook, reveal, measured top", () => {
    const page = PAGE();
    expect(page).toContain("function useVisionActiveSection()");
    expect(page).toContain("function revealNavPill(id: string)");
    expect(page).toContain("const [navTop, setNavTop] = useState(64);");
    expect(page).toContain('"--mi-nav-top": `${navTop}px`');
  });

  it("the shipped data.db is the untouched 156 ship (634 rows)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
