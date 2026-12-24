/**
 * v1.4.204 — remove the "More" grid and the Popular Destinations
 * card (Aman, 11 Dec 2026 ~17:48 SGT: "Remove More and popular
 * destinations grid").
 *
 * Two removals, nothing else:
 * 1. The tab-bar menu panel's "More" secondary grid (Match Centre,
 *    Ahmedabad 2030, Medal tally, Schedule — added in v1.4.203 for
 *    the drawer leftovers). The panel keeps the six menu rows,
 *    Search row, light/dark toggle row and Lite mode row
 *    (Search and Lite rows later removed in v1.4.205).
 * 2. The Popular Destinations quick-links card in global search
 *    (unified-search.tsx empty state, shared desktop + mobile).
 *    Input, trending chips, recents, results sections and the
 *    athlete-scoped variant are unchanged.
 *
 * What is pinned here: both removals are total (markup, CSS, lib
 * data, testids), everything around them is intact, and
 * PATCH_NOTES §204 is prepended with the history kept.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  TAB_ITEMS,
  MENU_ITEMS,
  tabKeyForLocation,
} from "../../client/src/lib/tab-bar-203";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.204 — More grid removed from the tab-bar panel", () => {
  it("the panel renders no More heading, grid or secondary items", () => {
    const m = read("client/src/components/tab-bar.tsx");
    expect(m).not.toContain("mi-203-more-head");
    expect(m).not.toContain("mi-203-more-grid");
    expect(m).not.toContain("mi-203-more-item");
    expect(m).not.toContain("SECONDARY_ITEMS");
    for (const t of ["tabmenu-match-centre", "tabmenu-ahmedabad", "tabmenu-medals", "tabmenu-schedule"]) {
      expect(m).not.toContain(t);
    }
  });

  it("the panel keeps the six rows and theme toggle (Search/Lite rows removed §205)", () => {
    const m = read("client/src/components/tab-bar.tsx");
    expect(m).toContain("MENU_ITEMS.map");
    expect(m).not.toContain('data-testid="tabmenu-search"');
    expect(m).toContain('data-testid="tabmenu-theme"');
    expect(m).not.toContain('data-testid="button-lite"');
    expect(m).toContain('setTheme(isLight ? "dark" : "light")');
    expect(m).not.toContain("setLite(!lite)");
    // The pill itself is untouched.
    expect(m).toContain('data-testid="tabbar-dock"');
    expect(m).toContain('data-testid="tabbar-menu-panel"');
    expect(m).toContain("mi-203-indicator");
  });

  it("the lib carries no secondary data; tabs and menu rows unchanged", () => {
    const lib = read("client/src/lib/tab-bar-203.ts");
    expect(lib).not.toContain("SECONDARY_ITEMS");
    expect(TAB_ITEMS.map(t => t.key)).toEqual(["home", "events", "news", "search", "menu"]);
    expect(MENU_ITEMS.map(m => m.label)).toEqual(["Legacy", "Events", "News", "Vision2030", "Next Major", "Fun"]);
    expect(MENU_ITEMS.map(m => m.href)).toEqual([
      "/legacy",
      "/events",
      "/news",
      "/india-sports-vision-2030",
      "/next-major",
      "/fan-zone",
    ]);
    // The former grid destinations still light the Menu tab (the
    // routes exist; only the grid entry points are gone).
    expect(tabKeyForLocation("/games/ahmedabad-2030")).toBe("menu");
    expect(tabKeyForLocation("/medals")).toBe("menu");
    expect(tabKeyForLocation("/schedule")).toBe("menu");
    expect(tabKeyForLocation("/match-centre")).toBe("news");
  });

  it("the More CSS rules are gone; pill and panel CSS intact", () => {
    const css = read("client/src/components/tab-bar-203.css");
    expect(css).not.toContain(".mi-203-more-head");
    expect(css).not.toContain(".mi-203-more-grid");
    expect(css).not.toContain(".mi-203-more-item");
    expect(css).toContain(".mi-203-dock");
    expect(css).toContain(".mi-203-menu-panel");
    expect(css).toContain(".mi-203-menu-item");
    expect(css).toContain(".mi-203-tabbar");
  });
});

describe("v1.4.204 — Popular Destinations removed from search", () => {
  it("the empty state carries no quick-links card", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).not.toContain("Popular Destinations");
    for (const href of ["/match-centre", "/medals", "/para", "/games/asian-games/aichi-nagoya-2026", "/games/commonwealth-games/glasgow-2026", "/fan-zone"]) {
      expect(us).not.toContain(`handleSelect("${href}")`);
    }
    expect(us).not.toContain("55 Sports Match Centre & Results");
    expect(us).not.toContain("All-time Indian Medal History");
    expect(us).not.toContain("Fan Zone & Daily Sports Quiz");
  });

  it("input, trending, recents, results and the scoped variant are intact", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain('data-testid="input-unified-search"');
    expect(us).toContain("Trending Sports & Topics");
    expect(us).toContain("Recent Searches");
    expect(us).toContain("SEARCH_QUICK_CHIPS");
    expect(us).toContain("scopedAthletes");
    expect(us).toContain("search-result-athlete-");
    expect(us).toContain("search-result-news-");
    expect(us).toContain("search-result-sport-");
    expect(us).toContain("search-result-faq");
    expect(us).toContain("handleSelect");
    // The now-unused Link import went with the card.
    expect(us).not.toContain("import { Link, useLocation }");
    expect(us).toContain('import { useLocation } from "wouter"');
  });
});

describe("v1.4.204 — PATCH_NOTES stays cumulative", () => {
  it("prepends the §204 header and keeps the history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §204.0 What changed (summary)");
    expect(notes).toContain("## §203.0 What changed (summary)");
    expect(notes).toContain("## §202.0 What changed (summary)");
    expect(notes).toContain('popular destinations grid"). Nothing else changes');
  });
});
