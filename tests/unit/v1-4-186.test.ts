/**
 * v1.4.186 — layout and motion (§1–§12). Pure-module unit tests
 * plus source assertions pinning the wiring.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { hasChanged } from "../../client/src/lib/use-changed";
import {
  CANONICAL_TALLY,
  inCodeTallySplits,
  resolveTallySplits,
} from "../../client/src/lib/tally-api";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
// Strip block + line comments before asserting on rendered copy, so a
// removal note in a comment cannot mask (or fake) the live strings.
const stripComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

describe("v1.4.186 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.186 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.186 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.185 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.184 (on v1.4.182)");
    expect(notes).toContain("## §186.1 What changed (files)");
    expect(notes).toContain("## §186.2 Tests");
    expect(notes).toContain("## §186.4 Held");
  });
});

describe("v1.4.186 §1 — layout system", () => {
  const css = () => read("client/src/mi-premium.css");
  it("defines the wrap / reading / table widths", () => {
    const c = css();
    expect(c).toContain("--read: 720px");
    expect(c).toContain("--table: 1180px");
    expect(c).toContain(".mi-wrap.mi-wrap");
    expect(c).toContain("max-width: 1280px");
    expect(c).toContain(".mi-read");
    expect(c).toContain("max-width: var(--read)");
    expect(c).toContain(".mi-table");
    expect(c).toContain("max-width: var(--table)");
  });
  it("defines the 12/8/4 grid and the 8px rhythm", () => {
    const c = css();
    for (const cls of [".mi-grid-12", ".mi-grid-8", ".mi-grid-4"]) {
      expect(c).toContain(cls);
    }
    expect(c).toContain("repeat(12, minmax(0, 1fr))");
    expect(c).toContain("repeat(8, minmax(0, 1fr))");
    expect(c).toContain("repeat(4, minmax(0, 1fr))");
    expect(c).toContain("--mi-s1: 8px");
    expect(c).toContain("--mi-s2: 16px");
    expect(c).toContain("--mi-s3: 24px");
  });
  it("stays token-only: no raw hex anywhere", () => {
    expect(css()).not.toMatch(/#(?:[0-9a-fA-F]{3}){1,2}\b/);
  });
  it("applies the wrap to the §5–§10 pages (§7 Medals removed)", () => {
    expect(read("client/src/App.tsx")).toContain("mi-wrap");
    expect(read("client/src/pages/live.tsx")).toContain('className="mi-wrap');
    // /medals removal: the §7 page is deleted, not wrapped.
    expect(fs.existsSync(path.resolve(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    expect(read("client/src/App.tsx")).not.toContain('path="/medals"');
    expect(read("client/src/pages/athletes.tsx")).toContain('className="mi-wrap');
    expect(read("client/src/pages/news.tsx")).toContain('className="mi-wrap');
    // Events already sits at the table width (1180px) via .eh-wrap.
    expect(read("client/src/pages/events-hub.css")).toContain("max-width: 1180px");
  });
});

describe("v1.4.186 §2 — motion layer", () => {
  const css = () => read("client/src/mi-premium.css");
  it("defines every motion class in the layer", () => {
    const c = css();
    for (const cls of [
      ".mi-page-in",
      ".mi-reveal",
      ".mi-score-bump",
      ".mi-sweep",
      ".mi-tick",
      ".mi-bar",
      ".mi-bar-fill",
      ".mi-hero",
      ".mi-fixture-score",
      ".mi-card--story",
    ]) {
      expect(c).toContain(cls);
    }
    expect(c).toContain("140ms");
    expect(c).toContain("@keyframes mi-page-in");
    expect(c).toContain("@keyframes mi-score-bump");
    expect(c).toContain("@keyframes mi-sweep");
    expect(c).toContain("@keyframes mi-tick-roll");
  });
  it("switches the layer off under prefers-reduced-motion", () => {
    const c = css();
    const reduced = c.slice(c.indexOf("@media (prefers-reduced-motion: reduce)"));
    for (const cls of [
      ".mi-page-in",
      ".mi-reveal",
      ".mi-score-bump",
      ".mi-sweep",
      ".mi-tick",
      ".mi-hero",
    ]) {
      expect(reduced).toContain(cls);
    }
    expect(reduced).toContain("animation: none");
  });
  it("switches the layer off under the Lite switch", () => {
    const c = css();
    expect(c).toContain("html.lite .mi-page-in");
    expect(c).toContain("html.lite .mi-reveal");
    expect(c).toContain("html.lite .mi-score-bump");
    expect(c).toContain("html.lite .mi-sweep");
    expect(c).toContain("html.lite .mi-tick");
    expect(c).toContain("html.lite .mi-hero");
    expect(c).toContain("html.lite .mi-reveal");
    expect(c).toContain("html.lite .mi-skeleton::after");
  });
  it("gives the reveal a hook that reveals at once without IO or under reduced motion", () => {
    const m = read("client/src/lib/motion.ts");
    expect(m).toContain("export function useRevealScope");
    expect(m).toContain("mi-in");
    expect(m).toContain("prefersReducedMotion()");
  });
});

describe("v1.4.186 §3 — useChanged first-render guard", () => {
  it("keeps the hasChanged contract", () => {
    expect(hasChanged(undefined, "x")).toBe(true);
    expect(hasChanged("x", "x")).toBe(false);
    expect(hasChanged("x", "y")).toBe(true);
  });
  it("guards the first render in the hook", () => {
    const code = read("client/src/lib/use-changed.ts");
    expect(code).toContain("first-render guard");
    expect(code).toContain("firstRef");
    // The hook starts un-changed now (the 185 version started
    // changed on mount).
    expect(code).toContain("useState(false)");
    expect(code).not.toContain("useState(() => hasChanged(undefined, value))");
  });
});

describe("v1.4.186 §4 — PageSkeleton, route fade, crumbs", () => {
  it("skeleton uses the shared shimmer on the layout wrap", () => {
    const app = read("client/src/App.tsx");
    const skel = app.slice(app.indexOf("export function PageSkeleton"));
    expect(skel).toContain("mi-skeleton");
    expect(skel).toContain("mi-wrap");
    expect(skel).not.toContain("animate-pulse");
  });
  it("fades routes in 140 ms, keyed on the pathname", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('key={loc} className="mi-page-in"');
    expect(app).toContain("const [loc] = useLocation();");
  });
  it("crumbs sit on .mi-wrap", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('<div className="mi-wrap pt-4">');
  });
});

describe("v1.4.186 §5/§6 — Live", () => {
  const live = () => read("client/src/pages/live.tsx");
  it("fixture card: status tag, score bump + aria-live, calendar on scheduled", () => {
    const code = stripComments(live());
    expect(code).toContain("mi-score-bump");
    expect(code).toContain("mi-fixture-score");
    expect(code).toContain('aria-live="polite"');
    expect(code).toContain("mi-sweep");
    expect(code).toContain("<StatusTag");
    expect(code).toContain("<CalButton");
  });
  it("countdown digits roll per tick", () => {
    expect(live()).toContain('className="mi-tick');
    expect(live()).toContain("key={v}");
  });
  it("Where to watch sits on the premium card", () => {
    const code = live();
    expect(code).toContain("PremiumCard");
    expect(code).toContain("<PremiumCard testid={`watch-");
  });
});

describe("v1.4.186 §7 — Medals removed", () => {
  // /medals removal: medals.tsx is deleted; its replacement route
  // is /legacy, and the shared skeleton/bar/reading-width layer
  // survives in App.tsx + mi-premium.css.
  it("the fake telemetry pill and copy are gone with the page", () => {
    expect(fs.existsSync(path.resolve(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    const code = stripComments(read("client/src/pages/legacy-hub.tsx"));
    expect(code).not.toContain("Real-time Telemetry");
    expect(code).not.toContain("Live telemetry updating");
    expect(code).not.toContain("animate-pulse");
  });
  it("the loading shimmer and .mi-bar layer survive the page", () => {
    expect(read("client/src/App.tsx")).toContain("mi-skeleton");
    const css = read("client/src/mi-premium.css");
    expect(css).toContain(".mi-bar");
    expect(css).toContain(".mi-bar-fill");
  });
  it("the 720px reading width survives; the milestones block is gone", () => {
    const css = read("client/src/mi-premium.css");
    expect(css).toContain("--read: 720px");
    expect(css).toContain(".mi-read");
    expect(read("client/src/pages/legacy-hub.tsx")).not.toContain('className="mi-read relative space-y-0');
  });
});

describe("v1.4.186 §8 — Events", () => {
  const events = () => read("client/src/pages/events.tsx");
  it("reveals the hero and the grid", () => {
    const code = events();
    expect(code).toContain('className="eh-hero mi-reveal"');
    expect(code).toContain('className="eh-events mi-reveal"');
    expect(code).toContain("useRevealScope");
  });
  it("shimmers while the directory loads", () => {
    const code = events();
    expect(code).toContain('aria-label="Loading events"');
    expect(code).toContain('className="mi-skeleton"');
    expect(code).not.toContain("Loading the directory…");
  });
  it("leaves the hub card design untouched", () => {
    const code = events();
    expect(code).toContain("function HubEventCard");
    expect(code).toContain('className="eh-event');
  });
});

describe("v1.4.186 §9 — Athletes", () => {
  const athletes = () => read("client/src/pages/athletes.tsx");
  it("at-a-glance strip is the shared Stat component", () => {
    const code = athletes();
    expect(code).toContain('data-testid="athletes-glance"');
    expect(code).toContain("<Stat label=");
    expect(code).toContain('import { Stat } from "@/components/premium"');
  });
  it("reveals the featured cards once the directory loads", () => {
    const code = athletes();
    expect(code).toContain("useRevealScope");
    expect(code).toContain("mi-reveal mt-4 grid");
  });
  it("shimmers while loading; the profile keeps its Verified label", () => {
    expect(athletes()).toContain('className="mi-skeleton');
    expect(read("client/src/components/athlete-profile.tsx")).toContain("<Verified />");
  });
});

describe("v1.4.186 §10 — News", () => {
  const news = () => read("client/src/pages/news.tsx");
  it("story cards sit on .mi-card--story", () => {
    expect(news()).toContain("mi-card--story");
    expect(read("client/src/pages/home.tsx")).toContain("mi-card--story");
  });
  it("empty states are the shared EmptyState", () => {
    const code = news();
    expect(code).toContain("<EmptyState");
    expect(code).toContain('testid="news-desk-empty"');
    expect(code).toContain('testid="news-archive-empty"');
  });
  it("articles read at the 720px reading width", () => {
    const code = news();
    expect(code).toContain('className="mi-read mx-auto mt-8"');
    expect(code).toContain('className="mi-read mx-auto mt-10 space-y-6');
  });
});

describe("v1.4.186 §11 — Home (wrapper-only)", () => {
  it("binds the 1,507 tally to the medals API with the canonical fallback", () => {
    // The in-code datasets sum to the pinned 41 / 864 / 602 = 1,507.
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
    // No API: fallback. Stale API (live DB: CWG 563, grand 1,468):
    // fallback — the displayed total never moves from 1,507.
    expect(resolveTallySplits(undefined).total).toBe(1507);
    expect(
      resolveTallySplits([
        { key: "oly", gold: 10, silver: 10, bronze: 21, total: 41 },
        { key: "asian", gold: 204, silver: 266, bronze: 394, total: 864 },
        { key: "cwg", gold: 202, silver: 190, bronze: 171, total: 563 },
      ]).total,
    ).toBe(1507);
    // A matching API is used as-is (same numbers, same total).
    expect(
      resolveTallySplits([
        { key: "oly", gold: 10, silver: 10, bronze: 21, total: 41 },
        { key: "asian", gold: 204, silver: 266, bronze: 394, total: 864 },
        { key: "cwg", gold: 0, silver: 0, bronze: 0, total: 602 },
      ]),
    ).toEqual({ olympics: 41, asianGames: 864, commonwealthGames: 602, total: 1507 });
    // A row missing entirely: fallback.
    expect(
      resolveTallySplits([
        { key: "oly", gold: 10, silver: 10, bronze: 21, total: 41 },
      ]).total,
    ).toBe(1507);
    const widget = read("client/src/components/medal-tally-widget.tsx");
    expect(widget).toContain('queryKey: ["/api/medals/overview"]');
    expect(widget).toContain("resolveTallySplits");
  });
  it("removes the stale Glasgow next-update line", () => {
    const widget = stripComments(read("client/src/components/medal-tally-widget.tsx"));
    expect(widget).not.toContain("Next update: Glasgow");
    expect(widget).not.toContain("f1-next-update");
  });
  it("removes the fake pulses", () => {
    const home = stripComments(read("client/src/pages/home.tsx"));
    expect(home).not.toContain("blinking");
    expect(home).not.toContain("pins pulse");
    expect(home).not.toContain("pv-pin-ring");
    expect(home).not.toContain("ping-ring");
    const css = read("client/src/mi-home-v18.css");
    expect(css).not.toContain("mi18-pinhalo");
    expect(css).not.toContain("mi18-pvping");
    expect(css).not.toContain("mi18-pv-ring");
    expect(css).not.toContain("mi18-runpulse");
    // The date-gated Test "Live" pills stay: they only render on real
    // Test days (19–23 Nov / 27 Nov–1 Dec), when a match is in progress.
    expect(read("client/src/components/home-f1.tsx")).toContain("Live · Day {day} of 5");
  });
  it("keeps the homepage structure: no sections added or removed", () => {
    const home = read("client/src/pages/home.tsx");
    for (const c of [
      "<StoriesRow",
      "<F1Hero",
      "<MedalTallyWidget",
      "<FollowIndiaCarousel",
      "<ForYou",
      "<DeskNews",
      "<PlayTeaser",
      "<AthletesWatch",
      "<EventCentre",
      "<FeaturedMajors",
      "<DeadlinesCalendar",
      "<RoadToLACluster",
      "<GoldenMoments",
      "<GrassrootsSection",
      "<StartHere",
      "<AiDesk",
      "<F1Closing",
    ]) {
      expect(home).toContain(c);
    }
  });
});
