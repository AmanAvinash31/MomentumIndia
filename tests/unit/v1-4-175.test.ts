/**
 * Patch v1.4.175 (on v1.4.174) — the eight motion animations from the
 * approved before/after preview, built into the site code.
 *
 * Targets (approved 4 Dec 2026, "Lets incorporate"):
 *  1. scrolling ticker → Match Centre latest-results strip
 *  2. tally bars grow + count-up → /medals pages + homepage widget
 *     (widget split bars already animate — verified, not duplicated)
 *  3. athlete cards tilt / zoom / gleam → /athletes + Games medal lists
 *  4. scroll-drawn timeline → NEW "Games journey" on /medals only
 *  5. winning-moments slideshow → BOTH Games pages, honest photos only
 *  6. map pins drop + tap ripple → /events map + homepage map
 *  7. FLIP filter → /events, /athletes, /news
 *  8. pulsing dot → next-fixture pin + homepage "Next up" chip
 *     (Match Centre has no "Under way" indicator — nothing to pulse)
 *
 * Hard rules pinned here: no LIVE label anywhere; the ticker flashes
 * only on a real wire change, never an invented score; tilt is
 * desktop-pointer only; prefers-reduced-motion switches it all off;
 * transform/opacity only; no totals changes; the only new content is
 * the Games-journey section, with the verified figures below.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.175 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.175 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.175 (on v1.4.174)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.174 (on v1.4.173)");
    expect(notes).toContain("## §175.0 What changed (summary)");
    expect(notes).toContain("Games journey");
  });
});

describe("v1.4.175 — shared motion layer", () => {
  it("exists with the in-view, observe-once and FLIP hooks", () => {
    const lib = read("client/src/lib/motion.ts");
    expect(lib).toContain("export function prefersReducedMotion");
    expect(lib).toContain("export function useInViewOnce");
    expect(lib).toContain("export function observeOnce");
    expect(lib).toContain("export function useFlipList");
    expect(lib).toContain("IntersectionObserver");
    expect(lib).toContain("data-flip-key");
    expect(lib).toContain("prefers-reduced-motion");
  });

  it("defines the motion keyframes; the medals-page body tone and Games-journey styles are gone", () => {
    const css = read("client/src/index.css");
    expect(css).toContain("@keyframes mi-ticker-scroll");
    expect(css).toContain("@keyframes mi-pin-drop");
    expect(css).toContain("@keyframes mi-ripple");
    expect(css).toContain("@keyframes mi-gleam-sweep");
    expect(css).toContain(".mi-ticker-track");
    expect(css).toContain(".mi-gleam.mi-inview::after");
    expect(css).toContain(".mi-tilt");
    // /medals removal: the body.medals-page tone block and every
    // .gj-* Games-journey style were deleted from index.css.
    expect(css).not.toContain("body.medals-page");
    expect(css).not.toContain("#0c1226");
    expect(css).not.toContain(".gj-line-fill");
    expect(css).not.toContain(".gj-");
  });
});

describe("v1.4.175 — tally bars grow and totals count up", () => {
  it("StackBar grows on scroll into view with a stagger delay", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).toContain("mi-bar-grow");
    expect(site).toContain("useInViewOnce");
    expect(site).toContain("delayMs");
    expect(site).toContain("transitionDelay");
  });

  it("CountUp animates on scroll into view but keeps the final value in aria-label", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).toContain("requestAnimationFrame");
    expect(site).toContain("aria-label={to.toLocaleString");
    expect(site).toContain("scrolledIn");
    // starts at 0 (never flashes its final value before counting up);
    // a total already in view on mount is set to final before paint.
    expect(site).toContain("useState(0)");
    expect(site).toContain("getBoundingClientRect");
    expect(site).toContain("useLayoutEffect");
  });
});

describe("v1.4.175 — ticker flashes only on a real wire change", () => {
  it("renders a scrolling ticker, re-keys by headline, and arms the flash after the first fetch", () => {
    const strip = read("client/src/components/latest-scores-strip.tsx");
    expect(strip).toContain("mi-ticker");
    expect(strip).toContain("mi-flash");
    expect(strip).toContain("key={r.headline}");
    expect(strip).not.toContain("key={i}");
    expect(strip).toContain("prevHeadlines");
    expect(strip).toContain("useReducedMotion");
    expect(strip).not.toContain("Live now");
  });
});

describe("v1.4.175 — Games journey removed with /medals", () => {
  it("the Games-journey component and the medals page are deleted", () => {
    // /medals removal: games-journey.tsx (Hangzhou 106, Paris 6,
    // Glasgow 39, Aichi 85, Los Angeles 2028) went with the page.
    for (const rel of [
      "client/src/components/games-journey.tsx",
      "client/src/pages/medals.tsx",
      "client/src/components/tally-hub.tsx",
      "client/src/components/charts.tsx",
      "client/src/data/medal-progression.ts",
    ]) {
      expect(fs.existsSync(path.resolve(ROOT, rel)), rel).toBe(false);
    }
    expect(read("client/src/App.tsx")).not.toContain("GamesJourney");
    expect(read("client/src/index.css")).not.toContain(".gj-");
  });

  it("is no longer wired anywhere; /medals redirects to /legacy", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("GamesJourney");
    expect(app).not.toContain("medals-page");
    expect(app).not.toContain('path="/medals"');
    expect(app).toContain('path="/legacy"');
    expect(read("client/src/lib/seo.ts")).toContain('["/medals", "/legacy"]');
  });
});

describe("v1.4.175 — winning-moments slideshow, honest photos only", () => {
  it("auto-advances with crossfade + Ken Burns and pauses on hover/touch", () => {
    const show = read("client/src/components/games-moments-slideshow.tsx");
    expect(show).toContain("setInterval");
    expect(show).toContain("3800");
    expect(show).toContain("onMouseEnter");
    expect(show).toContain("onTouchStart");
    expect(show).toContain("prefersReducedMotion");
    const css = read("client/src/pages/games-2026-defining-days.css");
    expect(css).toContain("@keyframes dd-kenburns");
    expect(css).toContain(".dd-moment.is-active");
  });

  it("uses only the verified venue/portrait/sprinter photos, never the 2016 Mirabai photo", () => {
    const page = read("client/src/pages/games-2026-defining-days.tsx");
    expect(page).toContain("GamesMomentsSlideshow");
    expect(page).toContain("real-nagoya-stadium-1200.webp");
    expect(page).toContain("real-vithya-ramraj.webp");
    expect(page).toContain("hub-asian-games-2026.webp");
    expect(page).toContain("ovo-hydro-glasgow-1200.webp");
    expect(page).toContain("real-glasgow-hampden.webp");
    expect(page).toContain("hub-glasgow-2026.webp");
    expect(page).not.toContain("real-mirabai-chanu.webp");
    expect(page).toContain("400m hurdles bronze medallist");
  });

  it("gleams the explorer monograms (the hero totals stay plain — they are above the fold, so a count-up would render its final value immediately)", () => {
    const page = read("client/src/pages/games-2026-defining-days.tsx");
    expect(page).toContain("mi-gleam");
    expect(page).toContain("observeOnce");
    expect(page).toContain("{data.total} medals.");
    expect(page).toContain("{data.gold}");
  });
});

describe("v1.4.175 — athlete cards tilt, zoom and gleam", () => {
  it("featured cards tilt on fine pointers and gleam on scroll into view", () => {
    const athletes = read("client/src/pages/athletes.tsx");
    expect(athletes).toContain("mi-tilt");
    expect(athletes).toContain("mi-gleam");
    expect(athletes).toContain("pointer: fine");
    expect(athletes).toContain("group-hover:scale-105");
    expect(athletes).toContain("useFlipList");
  });

  it("the ID card medal chips gleam", () => {
    const profile = read("client/src/components/athlete-profile.tsx");
    expect(profile).toContain("mi-gleam");
    expect(profile).toContain("useInViewOnce");
  });
});

describe("v1.4.175 — map pins (events reverted in v1.4.179)", () => {
  // v1.4.179 reverted the events map to its 171 version on Aman's word
  // (the whole /events page as it was in 171): the drop-in, tap ripple
  // and pulsing next-fixture pin are gone from /events. The homepage
  // map pins keep the 175 motion (next test), as do the tally bars,
  // athlete cards, /medals journey and Games slideshow.
  it("the events map is back to the 171 static pins (no drop/ripple/pulse)", () => {
    const map = read("client/src/components/events/events-hub-map.tsx");
    expect(map).not.toContain("ehm-pin--drop");
    expect(map).not.toContain("ehm-pin--rip");
    expect(map).not.toContain("ehm-pin--next");
    expect(map).not.toContain("nextId");
    expect(map).not.toContain("droppedRef");
    expect(map).not.toContain("renderedRef");
    const css = read("client/src/pages/events-hub.css");
    expect(css).not.toContain(".ehm-pin--next::after");
    expect(css).not.toContain(".ehm-pin-ripple");
    expect(css).not.toContain(".ehm-pin--drop");
  });

  it("the homepage map drops its pins; the Next-up chip dot is static (v1.4.186 §11)", () => {
    const home = read("client/src/pages/home.tsx");
    expect(home).toContain("mi-pin-drop");
    // The one-shot ripple is gone with the rings in 186 §11 — the
    // pins drop in once and then sit still.
    expect(home).not.toContain("pv-pin-ripple");
    expect(home).toContain("mi-svg-pin");
    const css = read("client/src/mi-home-v18.css");
    expect(css).not.toContain("mi18-runpulse-saffron");
    expect(css).toContain(".chip.saffron .cdot");
  });
});

describe("v1.4.175 — FLIP glides the filtered lists", () => {
  it("wires the hook into /athletes and /news (not /events since v1.4.178)", () => {
    expect(read("client/src/pages/athletes.tsx")).toContain("useFlipList");
    expect(read("client/src/pages/news.tsx")).toContain("useFlipList");
    expect(read("client/src/pages/home.tsx")).toContain("data-flip-key={a.slug}");
  });
});
