/**
 * v1.4.106 — Aman, 24 Nov 2026: "Remove 1 and 6" (the Medal Race and
 * the News carousel rail) + "Fix both" (the two readability issues
 * found in the v1.4.105 browser showcase).
 *
 * 1. Medal Race (#1) REMOVED: the "The race so far" block is gone from
 *    the per-Games pages; the EditionChart below it stays.
 * 2. News carousel rail (#6) REMOVED: the "Top stories" rail is gone
 *    from /news; the masonry grid below it stays.
 * 3. Legacy Race top bar: the darkest bar (the leader, e.g. Athletics
 *    357) used rgb(38,48,102), which blended into the track and read
 *    as no bar. The race bars now floor the heat scale at 72% of the
 *    max — the leader's bar is clearly visible, darker still means
 *    more medals, and the shared heatRGB/heatColor scale (heatmap and
 *    mosaic) is untouched.
 * 4. Compare slider default state: at the 50% divider the opponent's
 *    side showed only empty track (both panels were left-aligned).
 *    The opponent panel now anchors its content to the right edge, so
 *    both nations are visible at the default position. The wipe/drag
 *    interaction and the metric bars below are unchanged.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const exists = (p: string) => fs.existsSync(path.join(process.cwd(), p));

describe("v1.4.106 — Medal Race (#1) is removed", () => {
  it("the per-Games medals pages are gone, MedalRace with them", () => {
    // /medals + sub-pages removed: the page file itself is deleted and
    // App.tsx routes /legacy instead — no MedalRace anywhere.
    expect(exists("client/src/pages/medals.tsx")).toBe(false);
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("MedalRace");
    expect(app).not.toContain("medal-race");
    expect(app).not.toContain("The race so far");
    expect(app).not.toContain('path="/medals"');
    expect(app).toContain('path="/legacy"');
  });

  it("the MedalRace component file is gone", () => {
    expect(exists("client/src/components/medal-race.tsx")).toBe(false);
  });
});

describe("v1.4.106 — News carousel rail (#6) is removed", () => {
  it("/news no longer imports or renders TopStoriesRail", () => {
    const src = read("client/src/pages/news.tsx");
    expect(src).not.toContain("TopStoriesRail");
    expect(src).not.toContain("top-stories-rail");
    expect(src).not.toContain("recentAll");
    // v1.4.189: the newsroom layout replaced the masonry Desk grid —
    // lead card, top-4 grid and date-grouped article list.
    expect(src).not.toContain("desk-masonry-grid");
    expect(src).toContain('data-testid="news-lead-story"');
    expect(src).toContain('data-testid="news-top-four"');
    expect(src).toContain('data-testid="news-article-list"');
  });

  it("the TopStoriesRail component file is gone", () => {
    expect(exists("client/src/components/top-stories-rail.tsx")).toBe(false);
  });
});

describe("v1.4.106 — Legacy Race top bar is visible", () => {
  it("renderRace floors the heat scale at 72% of the max", () => {
    const runtime = read("client/src/pages/legacy-hub-runtime.ts");
    expect(runtime).toContain("heatColor(Math.min(r.n,mx*0.72),mx)");
  });

  it("the shared heat scale is untouched — heatmap and mosaic keep the full dark end", () => {
    const runtime = read("client/src/pages/legacy-hub-runtime.ts");
    // heatRGB still lerps down to the darkest navy.
    expect(runtime).toContain("[38,48,102]");
    // The heatmap cells and the mosaic tiles still use the unfloored scale.
    expect(runtime).toContain("background:${heatColor(c,mx)}");
    expect(runtime).toContain("background:${heatColor(r.n,mx)}");
  });
});

describe("v1.4.106 — Compare slider shows both nations at the default position", () => {
  it("the opponent panel anchors its content to the right edge", () => {
    const src = read("client/src/components/compare-slider.tsx");
    expect(src).toContain('<NationPanel n={other} align="right" />');
    expect(src).toContain('align === "right"');
    expect(src).toContain("justify-end");
    // The opponent's bar fill anchors right, so it is visible past the divider.
    expect(src).toContain("flex-row-reverse");
    // India's panel stays left-aligned (the default).
    expect(src).toContain('<NationPanel n={INDIA} />');
  });

  it("the default divider stays at 50 and the metric rows are unchanged", () => {
    const src = read("client/src/components/compare-slider.tsx");
    expect(src).toContain("useState(50)");
    expect(src).toContain("compareMetrics(INDIA, other)");
  });
});
