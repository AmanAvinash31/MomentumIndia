/**
 * Patch v1.4.171 (on v1.4.170) — Aman's approved Games heroes redesign
 * (preview ~/workspace/games-heroes-redesign/index.html, approved
 * 2 Dec ~15:21 SGT): both Games pages get the LA28-style hero —
 * stadium photo behind, eyebrow, huge title, medal-split bar in the
 * countdown bar's treatment, note, "Explore the Defining Days" button,
 * Games Overview card — and the scroll story is deleted (all 4 story
 * files). No timer anywhere: both Games are past events.
 *
 * Recorded decisions, pinned here: hero titles use the numeral form
 * ("85 medals."), the approved scroll-story preview hero wording;
 * Glasgow athletes = 124 flagged off in Delhi on 7 Jul 2026 (122
 * competed — Aman's call 2 Dec ~16:08 SGT: "Switch to 124 —
 * flagged off"); gutters are the site's 18px (v1.4.168 rule), so the
 * h1 sits 4px further right at 390 than the preview's 14px wrap.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  AICHI,
  GLASGOW,
} from "@/data/games-2026-defining-days";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const PAGE = () => read("client/src/pages/games-2026-defining-days.tsx");
const DATA = () => read("client/src/data/games-2026-defining-days.ts");
const CSS = () => read("client/src/pages/games-2026-defining-days.css");
const exists = (rel: string) => fs.existsSync(path.join(ROOT, rel));
const SRC = () => PAGE().slice(PAGE().indexOf("import { useEffect"));

/** First sentence, mirroring the page's firstSentence helper. */
const firstSentence = (text: string) => {
  const i = text.indexOf(". ");
  return i === -1 ? text : text.slice(0, i + 1);
};

describe("v1.4.171 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.171 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.171 (on v1.4.170)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.170 (on v1.4.169)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.169 (on v1.4.168)");
    expect(notes).toContain("4 deleted files");
    expect(notes).toContain("No timer");
  });
});

describe("v1.4.171 — hero data: kickers, overview cards, medal splits", () => {
  it("kickers and overview facts are the approved preview's, verbatim", () => {
    expect(AICHI.heroKicker).toBe("Asian Games · Nagoya · 2026");
    expect(GLASGOW.heroKicker).toBe("Commonwealth Games · Glasgow · 2026");
    expect(AICHI.overviewGames).toBe("Asian Games");
    expect(AICHI.overviewDates).toBe("19 Sep – 4 Oct 2026");
    expect(AICHI.overviewHost).toBe("Nagoya, Aichi, Japan");
    expect(GLASGOW.overviewGames).toBe("Commonwealth Games");
    expect(GLASGOW.overviewDates).toBe("23 Jul – 2 Aug 2026");
    expect(GLASGOW.overviewHost).toBe("Glasgow, Scotland");
    // Athletes: Aichi 501 per PIB; Glasgow 124 flagged off in Delhi (122 competed).
    expect(AICHI.overviewAthletes).toBe(501);
    expect(GLASGOW.overviewAthletes).toBe(124);
    expect(AICHI.overviewAthletesSub).toBe("20 medal sports · 4th on the table");
    expect(GLASGOW.overviewAthletesSub).toBe("Flagged off in Delhi · 5 medal sports · 4th on the table");
    // The sports number in the sub is the trends list, not a second count.
    expect(AICHI.trends).toHaveLength(20);
    expect(GLASGOW.trends).toHaveLength(5);
    // Venue is the hero caption (already pinned in 168).
    expect(AICHI.heroCaption).toBe("Paloma Mizuho Stadium, Nagoya");
    expect(GLASGOW.heroCaption).toBe("The OVO Hydro, Glasgow");
  });

  it("medal splits are the verified totals, and the note is the intro's first sentence", () => {
    expect([AICHI.gold, AICHI.silver, AICHI.bronze]).toEqual([21, 27, 37]);
    expect([GLASGOW.gold, GLASGOW.silver, GLASGOW.bronze]).toEqual([13, 17, 9]);
    expect(AICHI.gold + AICHI.silver + AICHI.bronze).toBe(AICHI.total);
    expect(GLASGOW.gold + GLASGOW.silver + GLASGOW.bronze).toBe(GLASGOW.total);
    expect(firstSentence(AICHI.intro)).toBe(
      "India finished fourth at Aichi-Nagoya, earning 21 gold, 27 silver and 37 bronze medals.",
    );
    expect(firstSentence(GLASGOW.intro)).toBe(
      "India finished fourth at Glasgow, earning 13 gold, 17 silver and 9 bronze medals.",
    );
  });
});

describe("v1.4.171 — hero markup: the preview, in code", () => {
  it("hero section: photo var, kicker, numeral title, gradient line, badge", () => {
    const page = PAGE();
    expect(page).toContain('className="dd-hero-new"');
    expect(page).toContain('style={{ "--hero-photo": `url(${data.heroImage})` } as CSSProperties}');
    expect(page).toContain("{data.heroKicker}");
    expect(page).toContain("{data.total} medals.");
    expect(page).toContain("One nation.");
    expect(page).toContain('<span className="grad">One campaign.</span>');
    expect(page).toContain('<span className="status-badge completed">Completed</span>');
    // The old figure hero is gone (its class had a closing quote).
    expect(page).not.toContain('className="dd-hero"');
    expect(page).not.toContain("<figure");
  });

  it("medal-split bar replaces the countdown: gold/silver/bronze cells, no timer", () => {
    const page = PAGE();
    expect(page).toContain('className="dd-cd-bar"');
    expect(page).toContain("{data.gold}");
    expect(page).toContain("{data.silver}");
    expect(page).toContain("{data.bronze}");
    expect(page).toContain('<span className="num gold">');
    expect(page).toContain('<span className="num silver">');
    expect(page).toContain('<span className="num bronze">');
    expect(page).toContain('<span className="unit">Gold</span>');
    expect(page).toContain('<span className="unit">Silver</span>');
    expect(page).toContain('<span className="unit">Bronze</span>');
    // No timer anywhere on the page (past events).
    expect(SRC().toLowerCase()).not.toContain("countdown");
    expect(SRC()).not.toMatch(/\b(DAYS|HOURS|MINS|SECS)\b/);
    expect(page).not.toContain("cd-timer");
    expect(page).not.toContain("setInterval");
  });

  it("note, button and overview card come from the data", () => {
    const page = PAGE();
    expect(page).toContain("firstSentence(data.intro)");
    expect(page).toContain('className="dd-cd-note"');
    expect(page).toContain('className="dd-btn-follow"');
    expect(page).toContain('href="#ring"');
    expect(page).toContain("Explore the Defining Days");
    expect(page).toContain('className="dd-overview"');
    expect(page).toContain("Games Overview");
    expect(page).toContain("{data.overviewGames}");
    expect(page).toContain("{data.overviewDates}");
    expect(page).toContain("{data.overviewHost}");
    expect(page).toContain("{data.heroCaption}");
    expect(page).toContain("{data.overviewAthletes}");
    expect(page).toContain("{data.overviewAthletesSub}");
    expect(page).toContain('className="dd-hero-caption"');
  });

  it("page order: hero → ring, with the button anchoring to the ring", () => {
    const page = PAGE();
    const hero = page.indexOf('className="dd-hero-new"');
    const main = page.indexOf("<main>");
    const ring = page.indexOf('id="ring"');
    expect(hero).toBeGreaterThan(-1);
    expect(main).toBeGreaterThan(hero);
    expect(ring).toBeGreaterThan(main);
  });
});

describe("v1.4.171 — hero CSS: the preview's tokens, scoped under .dd", () => {
  it("hero, grid, kicker, title, gradient and badge match the preview", () => {
    const css = CSS();
    expect(css).toContain(".dd .dd-hero-new {");
    expect(css).toContain("width: min(1240px, calc(100% - 36px));");
    expect(css).toContain("var(--hero-photo)");
    expect(css).toContain("linear-gradient(100deg, rgba(5, 13, 34, .94) 0%, rgba(8, 22, 49, .82) 52%, rgba(11, 33, 72, .55) 100%)");
    expect(css).toContain(".dd .dd-hero-new::after");
    expect(css).toContain("linear-gradient(90deg, #ff9933 0 33%, #f4f4f4 33% 66%, #138808 66% 100%)");
    expect(css).toContain(".dd .dd-hero-grid { display: grid; grid-template-columns: 1fr 348px;");
    expect(css).toContain(".dd .dd-hero-kicker");
    expect(css).toContain("color: #f5cd6b;");
    expect(css).toContain('.dd .dd-hero-new h1 { margin: 0; font-family: "Satoshi"');
    expect(css).toContain("font-size: clamp(2.6rem, 6vw, 4.6rem);");
    expect(css).toContain("linear-gradient(180deg, #93d95e 0%, #ffffff 48%, #ff8a2a 100%)");
    expect(css).toContain(".dd .dd-hero-new .status-badge.completed { background: #12264e;");
  });

  it("medal bar, note, button, caption and overview card match the preview", () => {
    const css = CSS();
    expect(css).toContain(".dd .dd-cd-bar {");
    expect(css).toContain("border: 1px solid rgba(233, 180, 76, .35);");
    expect(css).toContain(".dd .dd-cd-cell .num.gold { color: #e9b44c; }");
    expect(css).toContain(".dd .dd-cd-cell .num.silver { color: #aeb9cc; }");
    expect(css).toContain(".dd .dd-cd-cell .num.bronze { color: #d08a4a; }");
    expect(css).toContain(".dd .dd-cd-note {");
    expect(css).toContain(".dd .dd-btn-follow {");
    expect(css).toContain(".dd .dd-btn-follow:hover { background: #fff; color: #0a1730; }");
    expect(css).toContain(".dd .dd-hero-caption {");
    expect(css).toContain(".dd .dd-overview {");
    expect(css).toContain("background: rgba(5, 11, 26, .72);");
    expect(css).toContain(".dd .dd-ov-row {");
    expect(css).toContain(".dd .dd-ov-ic {");
    expect(css).toContain(".dd .dd-ov-label {");
    expect(css).toContain(".dd .dd-ov-value small {");
    // No second dark tone anywhere on the page.
    expect(css).not.toContain("background-color: #070c24");
  });
});

describe("v1.4.171 — scroll story deleted", () => {
  it("all 4 story files are gone and nothing references them", () => {
    expect(exists("client/src/pages/aichi-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/glasgow-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story.ts")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story-component.tsx")).toBe(false);
    const page = PAGE();
    expect(page).not.toContain("games-scroll-story");
    expect(page).not.toContain("ScrollStory");
    expect(page).not.toContain("storyEdition");
  });

  it("no regressions: forbidden figures absent, no innerHTML, no absolute paths", () => {
    for (const src of [SRC(), DATA()]) {
      expect(src).not.toContain("1,507");
      expect(src).not.toContain("1,662");
      expect(src).not.toContain("864");
      expect(src).not.toContain("innerHTML");
      expect(src).not.toContain("dangerouslySetInnerHTML");
    }
    const src = read("tests/unit/v1-4-171.test.ts");
    expect(src).not.toMatch(/\/home\//);
    expect(src).not.toMatch(/\/tmp\//);
  });
});
