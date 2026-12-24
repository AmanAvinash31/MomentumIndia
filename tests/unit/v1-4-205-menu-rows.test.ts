/**
 * v1.4.205 — remove the Search row and the Lite mode row from
 * the tab-bar menu panel (Aman, 11 Dec 2026 ~18:03 SGT:
 * "Remove the search and one lite mode from Menu").
 *
 * Two removals, nothing else:
 * 1. The panel's Search row ("Search / Athletes, sports,
 *    pages"). The pill's Search TAB is untouched and search
 *    itself is unchanged.
 * 2. The panel's Lite mode row + toggle. The Lite mode FEATURE
 *    stays: the footer LiteToggle (site.tsx, every viewport)
 *    still toggles it, and prefs.tsx still owns the state.
 *
 * The panel keeps the six menu rows (Legacy, Events, News,
 * Vision2030, Next Major, Fun) + the Light mode switch.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { TAB_ITEMS, MENU_ITEMS } from "../../client/src/lib/tab-bar-203";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.205 — Search and Lite rows removed from the panel", () => {
  it("the panel renders no Search row", () => {
    const m = read("client/src/components/tab-bar.tsx");
    expect(m).not.toContain('data-testid="tabmenu-search"');
    expect(m).not.toContain("Athletes, sports, pages");
    // The pill's Search tab is untouched.
    expect(TAB_ITEMS.map(t => t.key)).toEqual(["home", "events", "news", "search", "menu"]);
    expect(m).toContain("onSearchTab");
    expect(m).toContain('case "search":');
  });

  it("the panel renders no Lite mode row or toggle", () => {
    const m = read("client/src/components/tab-bar.tsx");
    expect(m).not.toContain('data-testid="button-lite"');
    expect(m).not.toContain("No photos or animation. Saves data.");
    expect(m).not.toContain("setLite");
    expect(m).not.toContain("Feather");
  });

  it("the Lite mode feature survives: footer toggle + prefs state", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).toContain("export function LiteToggle");
    expect(site).toContain('data-testid="button-lite"');
    expect(site).toContain("<LiteToggle dark />");
    const prefs = read("client/src/lib/prefs.tsx");
    expect(prefs).toContain("lite: boolean");
    expect(prefs).toContain("setLite");
  });

  it("the panel keeps the six rows + Light mode switch only", () => {
    const m = read("client/src/components/tab-bar.tsx");
    expect(m).toContain("MENU_ITEMS.map");
    expect(MENU_ITEMS.map(x => x.label)).toEqual(["Legacy", "Events", "News", "Vision2030", "Next Major", "Fun"]);
    expect(m).toContain('data-testid="tabmenu-theme"');
    expect(m).toContain("Light mode");
    expect(m).toContain('setTheme(isLight ? "dark" : "light")');
    expect(m).toContain('data-testid="tabbar-dock"');
    expect(m).toContain('data-testid="tabbar-menu-panel"');
    // One separator left: above the Light mode row.
    expect(m.split("mi-203-menu-sep").length - 1).toBe(1);
  });

  it("search itself is untouched", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain('data-testid="input-unified-search"');
    expect(us).toContain("SEARCH_QUICK_CHIPS");
    expect(us).not.toContain("Popular Destinations");
  });
});

describe("v1.4.205 — PATCH_NOTES stays cumulative", () => {
  it("keeps the §205 section in the cumulative history (v1.4.206 prepends above it)", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §205.0 What changed (summary)");
    expect(notes).toContain("## §204.0 What changed (summary)");
    expect(notes).toContain("## §203.0 What changed (summary)");
    expect(notes).toContain('one lite mode from');
  });
});
