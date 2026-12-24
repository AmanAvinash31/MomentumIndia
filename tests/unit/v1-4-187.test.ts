/**
 * v1.4.187 — Games pages tablet width (§187). One CSS file only:
 * the four 760px caps in games-2026-defining-days.css now share the
 * hero's 1240 measure, the Winning Moments slideshow is wrapped to
 * the same measure, and the day-story card keeps its reading width.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  CANONICAL_TALLY,
  inCodeTallySplits,
} from "../../client/src/lib/tally-api";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const CSS = () => read("client/src/pages/games-2026-defining-days.css");
// One rule = the single-line declaration block for a selector.
const rule = (css: string, selector: string) => {
  const i = css.indexOf(selector + " {");
  expect(i).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("}", i) + 1);
};
const HERO_MEASURE = "width: min(1240px, calc(100% - 36px))";

describe("v1.4.187 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.187 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.187 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.186 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.185 (on v1.4.182)");
    expect(notes).toContain("## §187.1 What changed (files)");
    expect(notes).toContain("## §187.2 Tests");
    expect(notes).toContain("## §187.3 Verification");
    expect(notes).toContain("## §187.4 Held");
  });
});

describe("v1.4.187 §1 — the four 760px caps are gone", () => {
  it("no max-width: 760px remains anywhere in the Games CSS", () => {
    expect(CSS()).not.toContain("max-width: 760px");
  });
  it("wrap / panel / sec / pagefoot no longer cap at 760px", () => {
    const css = CSS();
    for (const sel of [".dd .wrap", ".dd .panel", ".dd .sec", ".dd .pagefoot"]) {
      expect(rule(css, sel)).not.toContain("760px");
    }
  });
  it("panel, sec and pagefoot share the hero's measure", () => {
    const css = CSS();
    expect(rule(css, ".dd .dd-hero-new")).toContain(HERO_MEASURE);
    for (const sel of [".dd .panel", ".dd .sec", ".dd .pagefoot"]) {
      expect(rule(css, sel)).toContain(HERO_MEASURE);
      expect(rule(css, sel)).toContain("margin:");
      expect(rule(css, sel)).toContain("auto");
    }
    // .wrap only ever renders inside .pagefoot (tsx:1618), which
    // already carries the measure — it takes the 1240 cap, not a
    // second width:min() (that would subtract the gutters twice).
    expect(rule(css, ".dd .wrap")).toContain("max-width: 1240px");
    expect(rule(css, ".dd .wrap")).toContain("padding: 0 18px");
    // Inner paddings kept: 18px panel/sec.
    expect(rule(css, ".dd .panel")).toContain("padding: 24px 18px 26px");
    expect(rule(css, ".dd .sec")).toContain("padding: 0 18px");
  });
  it("the ring itself does not grow: #ringw still caps at 430px", () => {
    expect(rule(CSS(), ".dd #ringw")).toContain("width: min(100%, 430px)");
  });
});

describe("v1.4.187 §2 — Winning Moments wrapped to the same measure", () => {
  it("dd-moments sits on the hero measure, centred", () => {
    const r = rule(CSS(), ".dd .dd-moments");
    expect(r).toContain(HERO_MEASURE);
    expect(r).toContain("margin: 0 auto");
    expect(r).toContain("padding: 2.5rem 0 0");
  });
  it("the slideshow stage keeps its 16/9 shape and radius", () => {
    const r = rule(CSS(), ".dd .dd-moments-stage");
    expect(r).toContain("aspect-ratio: 16/9");
    expect(r).toContain("border-radius: 18px");
  });
});

describe("v1.4.187 §3 — day-story card keeps its reading width", () => {
  it("#dc is capped at its old effective width (724px) and centred", () => {
    const r = rule(CSS(), ".dd #dc");
    expect(r).toContain("max-width: 724px");
    expect(r).toContain("margin: 10px auto 0");
  });
  it("inner elements that already self-cap are untouched", () => {
    const css = CSS();
    // Constellation svg: 600px, centred. Section intro: 460px.
    expect(rule(css, ".dd .cons svg")).toContain("max-width: 600px");
    expect(rule(css, ".dd .cons svg")).toContain("margin: 0 auto 16px");
    expect(rule(css, ".dd .sec > p")).toContain("max-width: 460px");
  });
  it("no inner grid was redesigned", () => {
    const css = CSS();
    expect(rule(css, ".dd .stc")).toContain("grid-template-columns: 1fr 1fr");
    expect(rule(css, ".dd .gt")).toContain("grid-template-columns: repeat(3, 1fr)");
    expect(rule(css, ".dd .dec")).toContain("grid-template-columns: repeat(3, 1fr)");
  });
});

describe("v1.4.187 §4 — nothing else moved", () => {
  it("dark navy page tone unchanged", () => {
    expect(CSS()).toContain("background-color: #070b12;");
  });
  it("Games totals untouched in the unedited data file", () => {
    const data = read("client/src/data/games-2026-defining-days.ts");
    expect(data).toContain("total: 85,");
    expect(data).toContain("total: 39,");
    expect(data).toContain("gold: 21,");
    expect(data).toContain("gold: 13,");
  });
  it("canonical tally untouched (41 / 864 / 602 = 1,507)", () => {
    expect(inCodeTallySplits()).toEqual({
      olympics: 41,
      asianGames: 864,
      commonwealthGames: 602,
      total: 1507,
    });
    expect(CANONICAL_TALLY).toEqual({
      olympics: 41,
      asianGames: 864,
      commonwealthGames: 602,
      total: 1507,
    });
  });
  it("no TSX was touched: the shared component still renders both pages", () => {
    const shell = read("client/src/pages/games-2026.tsx");
    expect(shell).toContain(
      'export { AsianGames2026, CommonwealthGames2026 } from "./games-2026-defining-days";',
    );
    const tsx = read("client/src/pages/games-2026-defining-days.tsx");
    expect(tsx).toContain('className="panel"');
    expect(tsx).toContain('<section className="sec" id="daily">');
    expect(tsx).toContain('<div className="pagefoot">');
  });
});
