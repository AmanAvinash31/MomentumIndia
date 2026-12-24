/**
 * Patch v1.4.156 (on v1.4.155) — Vision 2030 design round 2.
 * Port of the approved v2 preview (~/workspace/vision-preview-v2.html,
 * sent 30 Nov ~17:34 SGT, approved by Aman 30 Nov ~17:35 SGT:
 * "Yes — build it as v1.4.156"). Layout only: no word or number on
 * the page changed.
 *
 * The four preview items, in the page's own design system:
 *   (1) Section rhythm — The argument and Roadmap on white full-bleed
 *       bands; "What you can do" on a navy full-bleed band (bookending
 *       the navy goal band at the top). Everything else stays cream.
 *   (2) Roadmap timeline — a horizontal spine with a dot above each
 *       phase card (desktop only); Phase 3 ringed orange with its year
 *       in orange, mirroring the hero ladder's hot 2030 step.
 *   (3) Trends "So what" — every takeaway is a highlighted callout:
 *       orange left rule, bold ink text, small-caps "SO WHAT" label
 *       (CSS ::before, no HTML text change). All six wordings
 *       byte-identical.
 *   (4) Hero photo band — a slim band under the ladder using the
 *       site's own /img/crowd.webp (the real crowd photo already on
 *       the site as the homepage hero background). No base64: the
 *       preview's data URI was preview-only packaging.
 *
 * Critical fix (caught by the preview's eye-check): on the navy band
 * the three CTA card titles rendered WHITE-ON-WHITE and invisible,
 * because the white panels inherit the band's white text colour while
 * only the eyebrow, paragraph and link have explicit colours. The
 * preview fixes it with .band-navy .panel{color:var(--ink)}; the port
 * is .mi2030-band-navy .mi2030-panel{color:var(--mi-ink)}.
 *
 * Kept unchanged: every word and number (copy and figures
 * byte-identical to the 155 tree); the 155 navigator fixes (shared
 * useVisionActiveSection() hook, revealNavPill(), fades, measured
 * sticky top via --mi-nav-top); the dot rail; the hero, goal band and
 * ladder (except the photo band added below the ladder); all sections,
 * charts, tables, details blocks, footer spacing, JSON-LD, the draft
 * pill, the "last checked" labels. data.db untouched (634 rows).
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

describe("v1.4.156 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.156 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH NOTES — v1.4.156 (on v1.4.155)");
    expect(notes).toContain("# PATCH NOTES — v1.4.155 (on v1.4.154)");
    expect(notes).toContain("# PATCH NOTES — v1.4.154 (on v1.4.153)");
  });
});

describe("v1.4.156 — (1) section rhythm: two white bands, one navy band", () => {
  it("The argument and Roadmap are white bands, Start is the navy band", () => {
    const page = PAGE();
    expect(page).toContain('<section id="argues" className="mi2030-band mi2030-band-white">');
    expect(page).toContain('<section id="roadmap" className="mi2030-band mi2030-band-white">');
    expect(page).toContain('<section id="start" className="mi2030-band mi2030-band-navy">');
    // v1.4.189 added a fourth band: the contents (TOC) section.
    expect(page).toContain('<section id="contents" className="mi2030-band mi2030-band-white" aria-label="Contents">');
    // No other section is banded: the rest stay on the cream base.
    expect(page.match(/className="mi2030-band/g)?.length).toBe(4);
  });

  it("bands are full-bleed via the preview's 50vw trick", () => {
    const css = CSS();
    // .mi2030 section is (0,1,1), so the band rule must be
    // .mi2030 section.mi2030-band (0,2,1) to win on padding.
    expect(css).toContain(".mi2030 section.mi2030-band { margin-left: calc(50% - 50vw); margin-right: calc(50% - 50vw); padding-left: calc(50vw - 50%); padding-right: calc(50vw - 50%); padding-top: 44px; padding-bottom: 34px; }");
    expect(css).toContain(".mi2030-band-white { background: #fff; }");
    expect(css).toContain("html.dark .mi2030-band-white { background: #262019; }");
    expect(css).toContain(".mi2030-band-navy { background: #081226; color: #fff; }");
    expect(css).toContain(".mi2030-band-navy .mi2030-kick { color: #FDBA74; }");
    expect(css).toContain(".mi2030-band-navy .mi2030-sub { color: rgba(255, 255, 255, .78); }");
    expect(css).toContain(".mi2030-band-navy .mi2030-pillars span { background: rgba(255, 255, 255, .14); color: #fff; }");
  });
});

describe("v1.4.156 — (2) roadmap timeline: spine, dots, hot Phase 3", () => {
  it("the phase grid is the timeline and Phase 3 carries the hot class", () => {
    const page = PAGE();
    expect(page).toContain('<div className="mi2030-grid mi2030-three mi2030-tl">');
    expect(page).toContain("{PHASES.map((ph, i) => (");
    expect(page).toContain('className={`mi2030-panel mi2030-ph${i === 2 ? " mi2030-hot" : ""}`}');
  });

  it("spine and dots exist in CSS, desktop only, Phase 3 ringed orange", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-tl { position: relative; margin-top: 26px; }");
    expect(css).toContain(".mi2030-tl::before { content: \"\"; position: absolute; top: -14px; left: 16.6%; right: 16.6%; height: 2px; background: var(--mi-line); }");
    expect(css).toContain(".mi2030-tl .mi2030-ph::before { content: \"\"; position: absolute; top: -19px; left: 50%; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: var(--mi-panel); box-shadow: 0 0 0 2px var(--mi-or); }");
    expect(css).toContain(".mi2030-tl .mi2030-ph.mi2030-hot { box-shadow: 0 0 0 2px var(--mi-or), 0 6px 20px rgba(74, 48, 20, .05); }");
    expect(css).toContain(".mi2030-tl .mi2030-ph.mi2030-hot .mi2030-yr { color: var(--mi-or); }");
    // Dark mode: html.dark .mi2030-ph:nth-child(3) is (0,3,1), which
    // would beat the (0,3,0) hot ring and restore the saffron inset.
    expect(css).toContain("html.dark .mi2030-tl .mi2030-ph.mi2030-hot { box-shadow: 0 0 0 2px var(--mi-or), 0 6px 20px rgba(0, 0, 0, .35); }");
  });

  it("spine and dots are hidden below 700px, like the preview", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-tl::before { display: none; }");
    expect(css).toContain(".mi2030-tl .mi2030-ph::before { display: none; }");
  });

  it("the phase data is unchanged — same three phases, same aims", () => {
    const page = PAGE();
    expect(page).toContain('{ yr: "PHASE 1 · 2027", t: "Foundations", a: "Aim: measure first, fix governance and integrity, and build the systems every later step depends on."');
    expect(page).toContain('{ yr: "PHASE 2 · 2028", t: "Expansion", a: "Aim: switch the systems on and widen delivery, while preparing for Los Angeles and the 2036 dialogue."');
    expect(page).toContain('{ yr: "PHASE 3 · 2029–30", t: "Delivery & Competitiveness", a: "Aim: show results at Ahmedabad 2030, close the vision period with evidence, and set the post-2030 horizon."');
  });
});

describe("v1.4.156 — (3) trends: all six takeaways are So-what callouts", () => {
  it("the takeaway gets the orange rule, bold ink text and SO WHAT label", () => {
    const css = CSS();
    // Scoped .mi2030 .mi2030-tk (0,2,0): the site-wide light-mode
    // de-lining rule html[data-theme="light"] * is (0,1,1) and would
    // otherwise win on border-color — the rule rendered, the width
    // applied, but the colour came out transparent in light mode.
    expect(css).toContain(".mi2030 .mi2030-tk { border-left: 3px solid var(--mi-or); padding-left: 12px; font-weight: 600; }");
    expect(css).toContain('.mi2030 .mi2030-tk::before { content: "So what"; display: block; font-size: 11px; font-weight: 900; letter-spacing: .12em; text-transform: uppercase; color: var(--mi-or); margin-bottom: 4px; }');
  });

  it("exactly six takeaways, wordings byte-identical to the 155 tree", () => {
    const page = PAGE();
    expect(page.match(/className="mi2030-tk"/g)?.length).toBe(6);
    expect(page).toContain("Up 27.1 points in 22 years. The 2030 figure is a modelled projection if 2010–22 trends continue, not a government target. The proposed ceiling is to hold it at 49.4%.");
    expect(page).toContain("Asian Games medals fell 20% from 2023 to 2026 (106 to 85), while Para sport kept rising. The Commonwealth drop (60 to 39) is not like-for-like: Glasgow 2026 had only 10 sports and no wrestling or shooting. Of India’s corrected 60 at Birmingham, 30 came from sports Glasgow dropped — on the sports both Games held, India went from 30 to 39.");
    expect(page).toContain("124 of 644 athletes came through Khelo India, and they won 42 of 106 medals (Ministry count, corrected after the ITA’s May 2024 decision stripping one bronze; the OCA table records 107). This is the case for backing the pipeline.");
    expect(page).toContain("The 2025–26 budget was cut by ₹447 cr during the year. The 2026–27 budget is a record, 34% above the revised figure.");
    expect(page).toContain("The new outlay is about 7.7 times the previous five years, so delivery capacity is now the test.");
    expect(page).toContain("Up 13.4%, but cricket’s share rose from 85% to 88.5%, so the growth is not reaching other sports.");
  });
});

describe("v1.4.156 — (4) hero photo band: the site's own crowd photo", () => {
  it("the band sits directly under the ladder, before the hero closes", () => {
    const page = PAGE();
    expect(page).toContain('<div className="mi2030-herophoto" role="img" aria-label="Crowd at a stadium" />');
    expect(page.indexOf("mi2030-ladder")).toBeLessThan(page.indexOf("mi2030-herophoto"));
    expect(page.indexOf("mi2030-herophoto")).toBeLessThan(page.indexOf("</header>"));
    // The ladder itself is untouched, hot 2030 step included.
    expect(page).toContain('<div className="mi2030-step hot"><div className="mi2030-yr">2030</div><h4>Prove it</h4>');
  });

  it("the band references /img/crowd.webp (150px desktop, 120px mobile)", () => {
    const css = CSS();
    expect(css).toContain('background: url("/img/crowd.webp") center 30% / cover no-repeat, #081226;');
    expect(css).toContain(".mi2030-herophoto { margin-top: 16px; height: 150px;");
    expect(css).toContain(".mi2030-herophoto { height: 120px; }");
    expect(css).toContain("html.dark .mi2030-herophoto { opacity: .92; }");
    expect(fs.existsSync(path.join(ROOT, "client/public/img/crowd.webp"))).toBe(true);
  });

  it("no base64 anywhere in the page: the preview's data URI was preview-only", () => {
    expect(PAGE() + CSS()).not.toContain("data:image");
  });
});

describe("v1.4.156 — critical fix: CTA titles visible on the navy band", () => {
  it("white panels on the navy band reset to ink", () => {
    const css = CSS();
    expect(css).toContain(".mi2030-band-navy .mi2030-panel { color: var(--mi-ink); }");
  });

  it("the three CTA cards keep their titles, links and copy", () => {
    const page = PAGE();
    expect(page).toContain("<h3>See the pathway</h3>");
    expect(page).toContain("<h3>Find sport near you</h3>");
    expect(page).toContain("<h3>Follow the story</h3>");
    expect(page).toContain('href="/pathway"');
    expect(page).toContain('href="/events"');
    expect(page).toContain('href="/news"');
  });
});

describe("v1.4.156 — 155 navigator fixes untouched", () => {
  it("the shared hook, revealNavPill and fades are still in place", () => {
    const page = PAGE();
    expect(page).toContain("function useVisionActiveSection() {");
    expect(page).toContain("function revealNavPill(id: string) {");
    expect(page).toContain("row.classList.toggle(\"mi2030-fade-l\", row.scrollLeft > 4);");
    expect(page).toContain("row.classList.toggle(\"mi2030-fade-r\", row.scrollLeft < max - 4);");
    const css = CSS();
    expect(css).toContain(".mi2030-nav .mi2030-wrap.mi2030-fade-r {");
    expect(css).toContain(".mi2030-nav .mi2030-wrap.mi2030-fade-l {");
    expect(css).toContain("top: var(--mi-nav-top, 64px);");
  });
});

describe("v1.4.156 — data untouched", () => {
  it("the shipped data.db is the untouched 155 ship (634 rows)", () => {
    const db = new Database(path.join(ROOT, "data.db"), { readonly: true });
    try {
      expect((db.prepare("SELECT COUNT(*) AS n FROM events_2026").get() as { n: number }).n).toBe(634);
    } finally {
      db.close();
    }
  });
});
