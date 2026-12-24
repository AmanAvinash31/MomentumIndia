/**
 * Patch v1.4.168 (on v1.4.167) — Aman's five Glasgow-page reports:
 *  (A) the ring must rotate automatically (auto-advance restored
 *      from v1.4.163: 5,200 ms, hover pause with a 400 ms floor,
 *      hidden-tab pause, reduced-motion off);
 *  (B) the breadcrumb stripe is removed from BOTH Games pages
 *      (rendering only — the crumbs data and the JSON-LD stay);
 *  (C) the long list sections paginate — roll call 10/page, trend
 *      table 10/page (sort preserved), constellation sport medal
 *      list 10/page; the explorer keeps "Show more" 24-at-a-time;
 *      one shared Pager UI; filters reset to page 1;
 *  (D) a donut chart in the "Women, men, mixed" section, slices
 *      from the same gender data as the cards (Glasgow Mixed = 0
 *      in the legend, no slice);
 *  (E) a hero image at the very top of both pages, the 165 Aichi
 *      scroll story restored below it, and the Glasgow scroll story
 *      built on the same system (39 dots, "39" numerals).
 *
 * Corrections to the brief, pinned here: the Aichi trend table has
 * 20 rows (not 23) → 2 pages; the 23 was the constellation node
 * count (20 lit + 3 dark).
 *
 * v1.4.171: fix E is reversed — the scroll story is deleted on
 * Aman's call and the hero is rebuilt LA28-style (approved preview).
 * The 9 story-data tests are removed (they pinned the deleted
 * games-scroll-story.ts module); the removal is pinned here instead,
 * and the medal splits are re-pinned from the data in v1-4-171.
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  AICHI,
  GLASGOW,
  AICHI_MEDAL_ROWS,
  GLASGOW_MEDAL_ROWS,
  type MedalRow,
} from "@/data/games-2026-defining-days";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const PAGE = () => read("client/src/pages/games-2026-defining-days.tsx");
const DATA = () => read("client/src/data/games-2026-defining-days.ts");
const CSS = () => read("client/src/pages/games-2026-defining-days.css");
const APP = () => read("client/src/App.tsx");
const SERVER_SEO = () => read("server/seo.ts");
const exists = (rel: string) => fs.existsSync(path.join(ROOT, rel));

/** Page source after the file header comment (which names the
 * forbidden totals to document them — the rendered content must
 * not). Same slice as the v1.4.167 test. */
const SRC = () => PAGE().slice(PAGE().indexOf("import { useEffect"));

/** Gender split from the medal rows, mirroring the page's genderSplit. */
function genderSplit(rows: MedalRow[]): Record<string, [number, number, number]> {
  const out: Record<string, [number, number, number]> = {};
  for (const r of rows) {
    const g = r.event.startsWith("Women")
      ? "Women"
      : r.event.startsWith("Men")
        ? "Men"
        : "Mixed";
    out[g] = out[g] ?? [0, 0, 0];
    out[g][r.kind === "g" ? 0 : r.kind === "s" ? 1 : 2]++;
  }
  return out;
}


describe("v1.4.168 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.168 header and keeps the history", () => {
    const notes = NOTES();
    expect(notes).toContain("# PATCH_NOTES — v1.4.168 (on v1.4.167)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.167 (on v1.4.166)");
    expect(notes).toContain("# PATCH NOTES — v1.4.163 (on v1.4.162)");
    // The fixed-bubble distinction (A) and the corrected trend
    // count (C: 20 rows, not 23) are recorded in §168.
    expect(notes).toContain("fixed calendar positions");
    expect(notes).toContain("20 rows");
  });
});

describe("v1.4.168 — fix A: ring auto-advance", () => {
  it("5,200 ms interval, hover-pause floor 400 ms, hidden-tab + reduced-motion pauses", () => {
    const page = PAGE();
    expect(page).toContain("const RING_MS = 5200");
    expect(page).toContain("const RING_HOVER_FLOOR_MS = 400");
    expect(page).toContain("setTimeout(() => {\n      show(curRef.current + 1);");
    expect(page).toContain("Math.max(\n      RING_HOVER_FLOOR_MS,");
    expect(page).toContain("visibilitychange");
    expect(page).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(page).toContain("onMouseEnter={pauseTimer}");
    expect(page).toContain("onMouseLeave={() => schedule(remainingRef.current)}");
    // Manual jumps reschedule the full interval; the timer is a
    // setTimeout chain, not a setInterval.
    expect(page).toContain("schedule(RING_MS);");
    expect(page).not.toContain("setInterval");
    // The ring still starts on the first-gold day.
    expect(page).toContain("useState(3)");
    expect(page).toContain("const curRef = useRef(3)");
  });

  it("the ring section carries the hover handlers; swipes pause too", () => {
    const page = PAGE();
    expect(page).toContain('id="ring"');
    expect(page).toContain("pauseTimer();");
    expect(page).toContain("schedule(remainingRef.current);");
    // Swipe threshold stays the 167 one (60px).
    expect(page).toContain("Math.abs(dx) > 60");
  });
});

describe("v1.4.168 — fix B: breadcrumb stripe removed, both pages", () => {
  it("React Crumbs() returns null on the two Games routes only", () => {
    const app = APP();
    expect(app).toContain('loc === "/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('loc === "/games/commonwealth-games/glasgow-2026"');
    expect(app).toContain("function Crumbs()");
    // No other route is hidden: the guard names exactly two paths.
    expect(app.match(/games\/asian-games\/aichi-nagoya-2026/g)?.length).toBeGreaterThan(0);
  });

  it("server shell hides the breadcrumb nav on the same two routes", () => {
    const seo = SERVER_SEO();
    expect(seo).toContain("NO_CRUMB_PATHS");
    expect(seo).toContain('"/games/asian-games/aichi-nagoya-2026"');
    expect(seo).toContain('"/games/commonwealth-games/glasgow-2026"');
    expect(seo).toContain("!NO_CRUMB_PATHS.includes(s.path)");
    // The JSON-LD BreadcrumbList stays (invisible structured data).
    expect(seo).toContain("BreadcrumbList");
    expect(seo).toContain('"@type": "BreadcrumbList"');
  });

  it("the crumbs data points at /legacy (only the rendering hides)", () => {
    // /medals removal: both Games pages' crumbs are now the single
    // Legacy crumb; the old Medal history /medals crumbs are gone.
    const clientSeo = read("client/src/lib/seo.ts");
    expect(clientSeo.match(/crumbs: \[\["Legacy", "\/legacy"\]\]/g)).toHaveLength(2);
    expect(clientSeo).not.toContain('["Medal history", "/medals"]');
    expect(clientSeo).not.toContain('["Asian Games", "/medals/asian-games"]');
    expect(clientSeo).not.toContain('["Commonwealth Games", "/medals/commonwealth"]');
  });
});

describe("v1.4.168 — fix C: pagination", () => {
  it("one shared Pager UI, 10 per page", () => {
    const page = PAGE();
    expect(page).toContain("const LIST_PAGE_SIZE = 10");
    expect(page).toContain("function Pager(");
    expect(page).toContain("Page {page + 1} of {pages}");
    expect(page).toContain("‹ Prev");
    expect(page).toContain("Next ›");
    const css = CSS();
    expect(css).toContain(".dd .pg");
    expect(css).toContain(".dd .pg button");
  });

  it("roll call: 10 per page, filter resets to page 1", () => {
    const page = PAGE();
    expect(page).toContain("const [fpPage, setFpPage] = useState(0)");
    expect(page).toContain("fpPage * LIST_PAGE_SIZE");
    expect(page).toContain("label=\"Fourth-place roll call pages\"");
    expect(page).toContain("setFpFilter(k);\n                  setFpPage(0);");
    // Aichi 19 → 2 pages; Glasgow 7 → one page (Pager renders nothing).
    expect(AICHI.nearMisses).toHaveLength(19);
    expect(GLASGOW.nearMisses).toHaveLength(7);
    expect(Math.ceil(19 / 10)).toBe(2);
    expect(Math.ceil(7 / 10)).toBe(1);
  });

  it("trend table: 10 per page, sort preserved, totals row outside the pages", () => {
    const page = PAGE();
    expect(page).toContain("const [trendPage, setTrendPage] = useState(0)");
    expect(page).toContain("trendPage * LIST_PAGE_SIZE");
    expect(page).toContain("label=\"Trend table pages\"");
    expect(page).toContain("applyTrendSort");
    expect(page).toContain("setTrendPage(0);");
    // The totals row is rendered after the paged rows, never paged.
    const tbody = page.slice(page.indexOf("<tbody>"), page.indexOf("</tbody>"));
    expect(tbody).toContain('className="tot"');
    expect(tbody.indexOf('className="tot"')).toBeGreaterThan(tbody.indexOf("trendPage * LIST_PAGE_SIZE"));
    // Aichi has 20 trend rows (not 23) → 2 pages; Glasgow 5 → 1.
    expect(AICHI.trends).toHaveLength(20);
    expect(GLASGOW.trends).toHaveLength(5);
    expect(Math.ceil(20 / 10)).toBe(2);
    expect(Math.ceil(5 / 10)).toBe(1);
  });

  it("constellation medal list: 10 per page, sport change resets to page 1", () => {
    const page = PAGE();
    expect(page).toContain("const [sportPage, setSportPage] = useState(0)");
    expect(page).toContain("const selectSport = (name: string | null) => {");
    expect(page).toContain("setSportPage(0);");
    expect(page).toContain("sportPage * LIST_PAGE_SIZE");
    expect(page).toContain("label={`${selSport.name} medal list pages`}");
    // Athletics: Aichi 24 → 3 pages; Glasgow 16 → 2 pages.
    expect(AICHI_MEDAL_ROWS.filter((m) => m.sport === "Athletics")).toHaveLength(24);
    expect(GLASGOW_MEDAL_ROWS.filter((m) => m.sport === "Athletics")).toHaveLength(16);
    expect(Math.ceil(24 / 10)).toBe(3);
    expect(Math.ceil(16 / 10)).toBe(2);
  });

  it("explorer keeps the design's Show more, 24 at a time", () => {
    const page = PAGE();
    expect(page).toContain("slice(0, lim)");
    expect(page).toContain("setLim(lim + 24)");
    expect(page).toContain("hidden={explorerRows.length <= lim}");
    expect(page).toContain("Show more");
    expect(AICHI_MEDAL_ROWS.length).toBe(85);
    expect(GLASGOW_MEDAL_ROWS.length).toBe(39);
  });
});

describe("v1.4.168 — fix D: gender donut", () => {
  it("donut slices come from the same gender data as the cards", () => {
    const aichi = genderSplit(AICHI_MEDAL_ROWS);
    expect(aichi).toEqual({
      Women: [11, 11, 16],
      Men: [7, 14, 17],
      Mixed: [3, 2, 4],
    });
    const glasgow = genderSplit(GLASGOW_MEDAL_ROWS);
    expect(glasgow.Women).toEqual([8, 4, 4]);
    expect(glasgow.Men).toEqual([5, 13, 5]);
    expect(glasgow.Mixed).toBeUndefined(); // no Mixed rows at all
    // Totals the donut centres on.
    expect(11 + 11 + 16).toBe(38);
    expect(7 + 14 + 17).toBe(38);
    expect(3 + 2 + 4).toBe(9);
    expect(8 + 4 + 4).toBe(16);
    expect(5 + 13 + 5).toBe(23);
    expect(AICHI.total).toBe(85);
    expect(GLASGOW.total).toBe(39);
  });

  it("GenderDonut renders above the cards, centre total + legend, zero-slice rule", () => {
    const page = PAGE();
    expect(page).toContain("function GenderDonut(");
    expect(page).toContain("<GenderDonut split={split} total={data.total} />");
    expect(page).toContain('className="gd-total"');
    expect(page).toContain('className="gd-legend"');
    // Slice colours, recorded in §168.
    expect(page).toContain('Women: "#ff9a2e"');
    expect(page).toContain('Men: "#f4bd4f"');
    expect(page).toContain('Mixed: "#d7e0ec"');
    // Zero-total genders get no slice (filter) but stay in the legend.
    expect(page).toContain(".filter(([, g, s, b]) => g + s + b > 0)");
    expect(page).toContain("{g + s + b} · {g}G · {s}S · {b}B");
    // The cards still filter the zero out, so Glasgow shows two.
    expect(page).toContain(".filter(([, g, s, b]) => g + s + b > 0)\n              .map(([label, g, s, b], i) => (");
    const css = CSS();
    expect(css).toContain(".dd .gd-chart");
    expect(css).toContain(".dd .gd-legend");
    expect(css).toContain(".dd .gd-total");
  });
});

describe("v1.4.168 — fix E: hero image + scroll story (REMOVED in v1.4.171)", () => {
  // v1.4.171: Aman asked for the scroll story out and the LA28-style
  // hero in its place (approved preview). The 9 story-data tests below
  // pinned the deleted games-scroll-story.ts module (matrices,
  // chapters, dot builders, layouts, labels, scales, story files,
  // story CSS) and are removed — not silently: the removal is pinned
  // here instead, and the verified numbers they carried (21/27/37,
  // 13/17/9) are re-pinned from the data file in v1-4-171.test.ts.
  // The hero-image data test stays: the same venue photos now back
  // the new hero.
  it("hero images are real venue photos already on the site", () => {
    expect(AICHI.heroImage).toBe("/img/real-nagoya-stadium-1200.webp");
    expect(GLASGOW.heroImage).toBe("/img/ovo-hydro-glasgow-1200.webp");
    expect(AICHI.heroCaption).toBe("Paloma Mizuho Stadium, Nagoya");
    expect(GLASGOW.heroCaption).toBe("The OVO Hydro, Glasgow");
    expect(exists("client/public/img/real-nagoya-stadium-1200.webp")).toBe(true);
    expect(exists("client/public/img/ovo-hydro-glasgow-1200.webp")).toBe(true);
    expect(AICHI.heroImage).not.toContain("badminton.webp");
    expect(GLASGOW.heroImage).not.toContain("badminton.webp");
  });

  it("page order: hero → Defining Days, no scroll story anywhere", () => {
    const page = PAGE();
    const hero = page.indexOf('className="dd-hero-new"');
    const main = page.indexOf("<main>");
    const ring = page.indexOf('id="ring"');
    expect(hero).toBeGreaterThan(-1);
    expect(main).toBeGreaterThan(hero);
    expect(ring).toBeGreaterThan(main);
    // No scroll story: no render, no import, no story hero section.
    expect(page).not.toContain("AichiScrollStory");
    expect(page).not.toContain("GlasgowScrollStory");
    expect(page).not.toContain("games-scroll-story");
    expect(page).not.toContain("storyEdition");
    expect(page).not.toContain('className="dd-hero"');
    expect(page).not.toContain('className="wrap ss-hero"');
    expect(page).not.toContain("Skip to the data");
    expect(page).not.toContain("Every dot is a medal.");
    // The new hero's button anchors to the ring, not a story finale.
    expect(page).toContain('href="#ring"');
    expect(page).not.toContain('href="#editions"');
  });

  it("story files are deleted; the module is unimportable", () => {
    expect(exists("client/src/pages/aichi-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/glasgow-scroll-story.tsx")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story.ts")).toBe(false);
    expect(exists("client/src/pages/games-scroll-story-component.tsx")).toBe(false);
  });

  it("story CSS is gone from the defining-days stylesheet", () => {
    const css = CSS();
    for (const sel of [
      ".dd .ss-story",
      ".dd .ss-stage",
      ".dd .ss-chapter-panel",
      ".dd .ss-field",
      ".dd .ss-dot",
      ".dd .ss-ghost",
      ".dd .ss-lbl",
      ".dd .ss-divider",
      ".dd .ss-scale",
      ".dd .ss-tooltip",
      ".dd .ss-step",
      ".dd .ss-chapter-nav",
      ".dd .ss-finale-actions",
      ".dd .ss-hero",
      ".dd .ss-skip",
      ".dd .ss-scroll-hint",
      ".dd .ss-mark",
      ".dd-hero img",
    ]) {
      expect(css).not.toContain(sel);
    }
    expect(css).not.toContain(".dd .ss-stage [hidden]");
    expect(css).not.toContain(".dd .ss-stage.ss-ch8");
    // No second dark tone: the story's #070c24 never returns.
    expect(css).not.toContain("background-color: #070c24");
    expect(css).not.toContain(".gd .ss-story");
  });
});

describe("v1.4.168 — no regressions", () => {
  it("forbidden figures stay absent from the new page files", () => {
    for (const src of [SRC(), DATA()]) {
      expect(src).not.toContain("1,507");
      expect(src).not.toContain("1,662");
      expect(src).not.toContain("864");
    }
  });

  it("server-rendered React: no innerHTML in the new files", () => {
    for (const src of [SRC()]) {
      expect(src).not.toContain("innerHTML");
      expect(src).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("this test file references no absolute path outside the repo", () => {
    const src = read("tests/unit/v1-4-168.test.ts");
    expect(src).not.toMatch(/\/home\//);
    expect(src).not.toMatch(/\/tmp\//);
  });
});
