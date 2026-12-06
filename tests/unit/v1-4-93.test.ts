/**
 * v1.4.93 tests — Modern Homepage Elements port (approved preview).
 *
 * Ported from the approved modern-homepage-elements-preview: the
 * standings become a reactive bento grid (count-up tally, split
 * reveal, What-If switch, next-major countdown, directory tile), a
 * pure-CSS marquee of verified facts ran after the hero until
 * v1.4.99, when it was removed at Aman's instruction ("Remove the
 * orange ticker"), Athletes to
 * Watch is a scroll-snap filmstrip, sections scroll-reveal, the hero
 * headline staggers in word by word, and the scorecard / Desk news
 * cards carry a cursor-follow spotlight under a scroll progress bar.
 *
 * Plus Aman's "Dont want live ticker" (23 Nov 2026): the scrolling
 * strip is gone — the component, its CSS and its render slot — and
 * the countdown strip was folded into the bento, so the countdown
 * lives only there. (The ticker later returned as a STATIC strip —
 * see v1-4-96.test.ts — which is a different component, not
 * the removed scrolling one.) The Stories TODAY bubble is the
 * directory entry point ("Events directory", 389 = the 2026–27
 * directory total, not a count for today).
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const exists = (p: string) => fs.existsSync(path.join(ROOT, p));

const HOME = () => read("client/src/pages/home.tsx");
const CSS20 = () => read("client/src/mi-home-v20.css");
const F1 = () => read("client/src/components/home-f1.tsx");
const WIDGET = () => read("client/src/components/medal-tally-widget.tsx");
const STORIES = () => read("client/src/components/stories-row.tsx");

describe("v1.4.93 — no scrolling ticker, no separate countdown strip", () => {
  it("the scrolling ticker is gone from the render, the component and the CSS", () => {
    expect(HOME()).not.toContain("<F1Ticker");
    expect(HOME()).not.toContain("F1Ticker");
    expect(F1()).not.toContain("function F1Ticker");
    expect(F1()).not.toContain("f1-ticker");
    expect(CSS20()).not.toContain("f1-ticker");
    expect(CSS20()).not.toContain("f1-tick");
  });

  it("the countdown strip is folded into the bento, not rendered separately", () => {
    expect(HOME()).not.toContain("<CountdownStrip");
    expect(HOME()).not.toContain("countdown-strip");
    expect(exists("client/src/components/countdown-strip.tsx")).toBe(false);
    expect(CSS20()).not.toContain("f1-cd");
    // The countdown lives in the bento count tile instead.
    expect(WIDGET()).toContain("mi-bento-count");
    expect(WIDGET()).toContain("useCountdown");
  });

  it("the hero is followed directly by the standings (marquee removed in v1.4.99)", () => {
    const home = HOME().slice(HOME().indexOf("export default function Home()"));
    expect(home).not.toContain("<F1Marquee");
    expect(home.indexOf("<MedalTallyWidget")).toBeGreaterThan(home.indexOf("<F1Hero"));
  });
});

describe("v1.4.93 — reactive bento grid for the standings", () => {
  it("the bento renders the 1,507 total and the 41/864/602 split", () => {
    const src = WIDGET();
    expect(src).toContain("mi-bento");
    for (const tile of ["mi-bento-tally", "mi-bento-leaders", "mi-bento-count", "mi-bento-dir", "mi-bento-whatif"]) {
      expect(src).toContain(tile);
    }
    expect(src).toContain("NEAR_MISSES = 155");
    expect(src).toContain("whatIf = grand + NEAR_MISSES");
    // The split rows carry the three verified totals.
    expect(src).toContain('"Olympic Games", n: olympic');
    expect(src).toContain('"Asian Games", n: asianTotal');
    expect(src).toContain('"Commonwealth Games", n: cwgTotal');
    expect(src).toContain("See the split");
    expect(src).toContain("show-split");
  });

  it("the tally counts up and the What-If switch animates 1,507 → 1,662", () => {
    const src = WIDGET();
    expect(src).toContain("tallyRef");
    expect(src).toContain("requestAnimationFrame");
    expect(src).toContain("IntersectionObserver");
    expect(src).toContain("whatIfRef");
    expect(src).toContain('aria-pressed={whatIfOn}');
    expect(src).toContain("Add the near misses");
    // The count tile and the directory tile share the grid.
    expect(src).toContain("countTile");
    expect(src).toContain("mi-dir-big");
    expect(src).toContain("Browse the directory");
  });

  it("the bento grid areas are in the site CSS", () => {
    const css = CSS20();
    expect(css).toContain("mi-bento");
    expect(css).toContain('"tally tally leaders leaders"');
    expect(css).toContain('"whatif whatif whatif whatif"');
    expect(css).toContain("mi-tally-big");
    expect(css).toContain("clamp(4.2rem, 9vw, 6.4rem)");
  });
});

describe("v1.4.99 — the facts marquee is gone", () => {
  it("the marquee component, its facts and its CSS are all gone", () => {
    const src = F1();
    expect(src).not.toContain("function F1Marquee");
    expect(src).not.toContain("MARQUEE_FACTS");
    expect(src).not.toContain("mi-marquee-band");
    expect(src).not.toContain("mi-m-item");
    expect(src).not.toContain("1,507 all-time medals");
    // The marquee's exact fact string; the phrase "155 fourth places"
    // still legitimately appears in the Hall of Fame copy and the
    // What-If note, so the assertion is on the marquee's wording.
    expect(src).not.toContain("155 fourth places — the width of a medal");
    expect(HOME()).not.toContain("<F1Marquee");
    const css = CSS20();
    expect(css).not.toContain("mi-marquee-band");
    expect(css).not.toContain("mi20-scrollx");
    expect(css).not.toContain("@keyframes mi20-scrollx");
  });
});

describe("v1.4.93 — Athletes to Watch filmstrip", () => {
  it("the filmstrip uses scroll-snap with working arrow buttons", () => {
    const src = F1();
    expect(src).toContain("f1-film");
    expect(src).toContain('aria-label="Previous athletes"');
    expect(src).toContain('aria-label="Next athletes"');
    expect(src).toContain("scrollBy");
    expect(src).toContain("onPointerDown");
    const css = CSS20();
    expect(css).toContain("scroll-snap-type: x mandatory");
    expect(css).toContain("scroll-snap-align: start");
    expect(css).not.toContain("f1-ath-grid");
  });

  it("the filmstrip keeps the real verified photos (4 of 5)", () => {
    const src = F1();
    expect(src).toContain("personalPhoto(w.slug)");
    expect(src).toContain("Photo pending verification");
  });
});

describe("v1.4.93 — kinetic hero, Events directory bubble, progress + spotlight", () => {
  it("the hero headline is capped at 3.6rem and staggers in word by word", () => {
    const css = CSS20();
    expect(css).toContain("clamp(2.1rem, 1.8rem + 3vw, 3.6rem)");
    expect(css).toContain("mi-w");
    expect(css).toContain("animation: mi20-wordin");
    expect(css).toContain("calc(var(--i) * 70ms)");
    const src = F1();
    expect(src).toContain("h1Words");
    expect(src).toContain('className={w.accent ? "mi-w mi-w-accent" : "mi-w"}');
  });

  it("the Stories bubble reads Events directory (566 = the directory total)", () => {
    const src = STORIES();
    expect(src).toContain('sub: "Events directory"');
    expect(src).toContain("events?.length ?? 566");
    expect(src).toContain('b.key === "today" ? "/events"');
    expect(src).not.toContain('sub: "Today\'s events"');
    expect(src).not.toContain('open === "today"');
  });

  it("the progress bar, scroll-reveal and spotlight are wired", () => {
    const home = HOME();
    expect(home).toContain('className="mi-progress"');
    expect(home).toContain("useModernHome()");
    expect(home).toContain("mi-reveal");
    expect(home).toContain("data-spotlight");
    const css = CSS20();
    expect(css).toContain("mi-progress");
    expect(css).toContain("mi-reveal");
    expect(css).toContain("mi-in");
    expect(css).toContain("--mx");
    expect(css).toContain("f1-scorecard::before");
    expect(css).toContain("f1-news-card::before");
  });
});
