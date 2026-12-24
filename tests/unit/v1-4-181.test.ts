/**
 * Patch v1.4.181 (on v1.4.180) — the Glasgow 2026 and Aichi-Nagoya
 * 2026 Games pages scroll up and down on their own on phones.
 * Aman, 5 Dec 2026 ~11:08 SGT, from his phone: "Check the glasgow
 * 2026 page its scrolling on its own", then "Same for aichi nagoya".
 *
 * Confirmed mechanism (measured by Muse on a smoke copy at 390px,
 * both pages): the Defining Days ring auto-advances every 5.2s;
 * the day card #dc (key={cur}, NO min-height) changes height
 * wildly per day — Glasgow 302px (quiet day) to 2,252px (big day),
 * Aichi 445px to 1,349px — so everything below the ring (Daily
 * Haul onwards) jumps up/down by up to ~1,950px (Glasgow) /
 * ~900px (Aichi) every 5.2s while the user reads further down.
 * Both pages share the one component, so one fix covers both.
 * The Winning Moments slideshow (fixed 16/9 stage) does NOT shift
 * layout. All four scrollIntoView calls in the file are click
 * handlers only.
 *
 * Fix (client/src/pages/games-2026-defining-days.tsx only): an
 * IntersectionObserver on #ringw (the circle — small enough to be
 * fully visible on a phone when the user is looking at the ring)
 * pauses the auto-advance while no part of the circle intersects
 * the viewport and reschedules with the remaining time when it
 * comes back. Every existing pause condition (hover, touch on #dc,
 * hidden tab, prefers-reduced-motion), the 5,200 ms interval, the
 * manual prev/next/day-tap controls and the card layout are
 * unchanged. No min-height on #dc: the tallest Glasgow day is
 * 2,252px, which would leave a huge empty gap on quiet days.
 *
 * §181.2 (same patch, same component family): the Winning Moments
 * slideshow's hover pause is gated to fine-pointer devices
 * (client/src/components/games-moments-slideshow.tsx). On a touch
 * phone a tap fires a synthesised mouseenter with NO matching
 * mouseleave, stranding the slideshow paused — measured 3/3
 * trials frozen 12s+ after a stage tap. The ring was tested the
 * same way (heading tap and day-card tap, touch + instrumented)
 * and does NOT strand — its tap fires mouseenter AND mouseleave,
 * so the ring's hover pause is deliberately UNCHANGED (pinned
 * below). Aman's "the Glasgow ring doesn't flip on its own" is
 * therefore NOT explained by the tap; see PATCH_NOTES §181.4.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const NOTES = () => fs.readFileSync(path.resolve(ROOT, "PATCH_NOTES.md"), "utf8");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const TSX = "client/src/pages/games-2026-defining-days.tsx";
const CSS = "client/src/pages/games-2026-defining-days.css";
const SHOW = "client/src/components/games-moments-slideshow.tsx";

function ruleBlock(css: string, selector: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const idx = clean.indexOf(selector);
  expect(idx).toBeGreaterThanOrEqual(0);
  const open = clean.indexOf("{", idx);
  const close = clean.indexOf("}", open);
  return clean.slice(open + 1, close);
}

describe("v1.4.181 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.181 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.184: the header is no longer the top one (184 prepends
    // above it), so this asserts presence, not position. The 184
    // test asserts startsWith on its own header.
    expect(notes).toContain("# PATCH_NOTES — v1.4.181 (on v1.4.180)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.180 (on v1.4.179)");
    expect(notes).toContain("## §181.0 What changed (summary)");
    expect(notes).toContain("## §181.1 What changed (files)");
    expect(notes).toContain("## §181.2 Tests");
    expect(notes).toContain("## §181.3 Verification");
    expect(notes).toContain("## §181.4 Left open");
    expect(notes).toContain("scrolls up down");
  });
});

describe("v1.4.181 — the ring pauses while it is off-screen", () => {
  it("observes the ring circle with an IntersectionObserver", () => {
    const tsx = read(TSX);
    expect(tsx).toContain('const ringwRef = useRef<HTMLDivElement | null>(null);');
    expect(tsx).toContain("ref={ringwRef}");
    expect(tsx).toContain("new IntersectionObserver");
    expect(tsx).toContain("io.observe(el)");
    expect(tsx).toContain("return () => io.disconnect();");
  });

  it("clears the timer when the circle leaves the viewport entirely", () => {
    const tsx = read(TSX);
    // The observer callback pauses (clears the timer, keeping the
    // remaining time) on the not-intersecting branch.
    expect(tsx).toContain("entries[0]?.isIntersecting");
    const obs = tsx.slice(tsx.indexOf("new IntersectionObserver"));
    expect(obs).toContain("pauseTimer();");
  });

  it("reschedules with the remaining time when the circle comes back", () => {
    const tsx = read(TSX);
    const obs = tsx.slice(tsx.indexOf("new IntersectionObserver"));
    expect(obs).toContain("schedule(remainingRef.current)");
  });

  it("the re-entry reschedule still respects reduced motion and hidden tabs", () => {
    const tsx = read(TSX);
    const obs = tsx.slice(tsx.indexOf("new IntersectionObserver"));
    expect(obs).toContain("!mq.matches && !document.hidden");
  });

  it("falls back gracefully where IntersectionObserver does not exist", () => {
    const tsx = read(TSX);
    expect(tsx).toContain('typeof IntersectionObserver === "undefined"');
  });
});

describe("v1.4.181 — the approved auto-advance behaviour is unchanged", () => {
  it("the interval is still 5,200 ms with the 400 ms hover floor", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("const RING_MS = 5200;");
    expect(tsx).toContain("const RING_HOVER_FLOOR_MS = 400;");
  });

  it("hover on the ring section still pauses, mouse-leave reschedules", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("onMouseEnter={pauseTimer}");
    expect(tsx).toContain("onMouseLeave={() => schedule(remainingRef.current)}");
  });

  it("touch on the day card still pauses the timer", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("onTouchStart");
    expect(tsx).toContain("pauseTimer();");
  });

  it("manual jumps still reschedule the full interval", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("schedule(RING_MS);");
    expect(tsx).toContain("onClick={() => show(cur - 1)}");
    expect(tsx).toContain("onClick={() => show(cur + 1)}");
  });

  it("hidden tabs and prefers-reduced-motion still never auto-advance", () => {
    const tsx = read(TSX);
    expect(tsx).toContain('window.matchMedia("(prefers-reduced-motion: reduce)")');
    expect(tsx).toContain("document.hidden");
    expect(tsx).toContain('document.addEventListener("visibilitychange", onVis)');
  });
});

describe("v1.4.181 — no min-height hack and nothing else touched", () => {
  it("the day card still has no min-height", () => {
    const block = ruleBlock(read(CSS), ".dd #dc {");
    expect(block).not.toContain("min-height");
  });

  it("all four scrollIntoView calls are still click handlers only", () => {
    const tsx = read(TSX);
    // v1.4.189's go() landing fix mentions scrollIntoView in a prose
    // comment — count code calls only (".scrollIntoView(").
    const hits = [...tsx.matchAll(/\.scrollIntoView\(/g)];
    expect(hits.length).toBe(4);
    // Each call sits inside an onClick handler (the nearest onClick
    // before it), never on a timer or an effect.
    for (const h of hits) {
      const before = tsx.slice(Math.max(0, (h.index ?? 0) - 400), h.index ?? 0);
      expect(before).toContain("onClick");
    }
    expect(tsx).not.toContain("setInterval");
  });

  it("the Winning Moments slideshow keeps its 3.8s interval and fixed 16/9 stage", () => {
    expect(read(SHOW)).toContain("setInterval(() => setIndex((i) => (i + 1) % slides.length), 3800)");
    const stage = ruleBlock(read(CSS), ".dd .dd-moments-stage {");
    expect(stage).toContain("aspect-ratio: 16/9");
  });

  it("the day card still remounts per day and the ring still loops", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("key={cur}");
    expect(tsx).toContain("const next = ((i % N) + N) % N;");
  });
});

describe("v1.4.181 §181.2 — the slideshow hover pause is fine-pointer only", () => {
  it("the hover pause checks for a fine pointer before pausing", () => {
    const tsx = read(SHOW);
    expect(tsx).toContain('window.matchMedia("(hover: hover) and (pointer: fine)")');
    expect(tsx).toContain("if (finePointer()) setPaused(true);");
    expect(tsx).toContain("if (finePointer()) setPaused(false);");
  });

  it("the touch pause/resume is unchanged", () => {
    const tsx = read(SHOW);
    expect(tsx).toContain("onTouchStart={() => setPaused(true)}");
    expect(tsx).toContain("onTouchEnd={() => setPaused(false)}");
  });

  it("the manual prev/next buttons still change the slide", () => {
    const tsx = read(SHOW);
    expect(tsx).toContain('aria-label="Previous moment"');
    expect(tsx).toContain('aria-label="Next moment"');
    expect(tsx).toContain("setIndex((index - 1 + slides.length) % slides.length)");
    expect(tsx).toContain("setIndex((index + 1) % slides.length)");
  });
});

describe("v1.4.181 §181.2 — the ring hover pause is deliberately unchanged", () => {
  it("the ring section still pauses on hover, no fine-pointer gate", () => {
    const tsx = read(TSX);
    expect(tsx).toContain("onMouseEnter={pauseTimer}");
    expect(tsx).toContain("onMouseLeave={() => schedule(remainingRef.current)}");
    expect(tsx).not.toContain("(hover: hover)");
    expect(tsx).not.toContain("pointer: fine");
  });

  it("the tap does not strand the ring: mouseenter and mouseleave are a pair", () => {
    // Measured on a smoke copy at 390px (touch tap, instrumented):
    // a heading tap fires mouseenter AND mouseleave, so the timer
    // pauses and immediately resumes — the day kept flipping.
    // This test pins the code shape that produces that pairing:
    // a single pauseTimer on enter and a single reschedule on leave.
    const tsx = read(TSX);
    expect(tsx.match(/onMouseEnter=\{pauseTimer\}/g)?.length).toBe(1);
    expect(tsx.match(/onMouseLeave=\{\(\) => schedule\(remainingRef\.current\)\}/g)?.length).toBe(1);
  });
});
