/**
 * v1.4.203 — tab bar port (approved preview, exact target).
 *
 * Aman approved the tab-bar preview 11 Dec 2026 ("Lets do it";
 * preview: ~/workspace/tab-bar-preview/index.html). The floating
 * pill (Home / Events / News / Search / Menu) shrinks on scroll,
 * expands into the full menu panel (no side drawer), and Search
 * opens the preview's bottom sheet around the real UnifiedSearch.
 *
 * What is pinned here:
 * - lib logic: preview scroll thresholds, five tab slots, six menu
 *   rows in the fixed order on real routes, quick chips, route ->
 *   tab. (The secondary-links grid shipped in v1.4.203 was removed
 *   in v1.4.204; its absence is pinned below.)
 * - component wiring: indicator, pop/draw animation hooks, backdrop,
 *   panel switches driving the real theme/Lite prefs, aria state.
 * - preview CSS values verbatim (glass, widths, radii, timings,
 *   sheet geometry, light tokens, reduced motion).
 * - the drawer, FAB, long-press and header hamburger stay gone;
 *   desktop nav and search presentation are untouched.
 * - PATCH_NOTES §203 prepended, cumulative history kept.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  DOCK_SHRINK_Y_PX,
  DOCK_SCROLL_DELTA_PX,
  DOCK_RESTORE_Y_PX,
  TAB_ITEMS,
  MENU_ITEMS,
  SEARCH_QUICK_CHIPS,
  dockCompact,
  tabKeyForLocation,
} from "../../client/src/lib/tab-bar-203";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

describe("v1.4.203 tab bar — lib logic", () => {
  it("pins the preview scroll thresholds", () => {
    expect(DOCK_SHRINK_Y_PX).toBe(140);
    expect(DOCK_SCROLL_DELTA_PX).toBe(4);
    expect(DOCK_RESTORE_Y_PX).toBe(90);
  });

  it("shrinks on scroll down past 140px, restores on scroll up or near the top, freezes under overlays", () => {
    // Scrolling down past the threshold compacts.
    expect(dockCompact(false, 200, 180, false)).toBe(true);
    // Small downward drift (<= 4px) does not.
    expect(dockCompact(false, 200, 197, false)).toBe(false);
    // Above 140px never compacts.
    expect(dockCompact(false, 140, 100, false)).toBe(false);
    // Scrolling up restores; near the top always restores.
    expect(dockCompact(true, 300, 320, false)).toBe(false);
    expect(dockCompact(true, 50, 40, false)).toBe(false);
    // No direction change keeps the current state.
    expect(dockCompact(true, 300, 298, false)).toBe(true);
    expect(dockCompact(false, 300, 298, false)).toBe(false);
    // Menu/search open freezes the state either way.
    expect(dockCompact(false, 400, 200, true)).toBe(false);
    expect(dockCompact(true, 400, 600, true)).toBe(true);
  });

  it("orders the five slots Home / Events / News / Search / Menu", () => {
    expect(TAB_ITEMS.map(t => t.key)).toEqual(["home", "events", "news", "search", "menu"]);
    expect(TAB_ITEMS.map(t => t.label)).toEqual(["Home", "Events", "News", "Search", "Menu"]);
    expect(TAB_ITEMS.map(t => t.href)).toEqual(["/", "/events", "/news", null, null]);
    expect(TAB_ITEMS.map(t => t.testid)).toEqual(["tab-home", "tab-events", "tab-news", "tab-search", "tab-menu"]);
  });

  it("orders the six menu rows Legacy / Events / News / Vision2030 / Next Major / Fun on real routes", () => {
    expect(MENU_ITEMS.map(m => m.label)).toEqual(["Legacy", "Events", "News", "Vision2030", "Next Major", "Fun"]);
    expect(MENU_ITEMS.map(m => m.href)).toEqual([
      "/legacy",
      "/events",
      "/news",
      "/india-sports-vision-2030",
      "/next-major",
      "/fan-zone",
    ]);
    // Preview sub-labels, verbatim.
    expect(MENU_ITEMS.map(m => m.sub)).toEqual([
      "Medals, near misses, champions",
      "The verified India directory",
      "The Momentum India Desk",
      "India: a sporting nation",
      "Road to LA 2028 · Ahmedabad 2030",
      "Polls, trivia, fantasy",
    ]);
  });

  it("the drawer/FAB/long-press leftovers' secondary grid is gone (v1.4.204)", () => {
    // v1.4.203 kept Match Centre / Ahmedabad 2030 / Medal tally /
    // Schedule reachable in a "More" secondary grid; Aman removed
    // it in v1.4.204 ("Remove More and popular destinations grid").
    const lib = read("client/src/lib/tab-bar-203.ts");
    expect(lib).not.toContain("SECONDARY_ITEMS");
    for (const t of ["tabmenu-match-centre", "tabmenu-ahmedabad", "tabmenu-medals", "tabmenu-schedule"]) {
      expect(lib).not.toContain(`testid: "${t}"`);
    }
    for (const href of ["/match-centre", "/games/ahmedabad-2030", "/medals", "/schedule"]) {
      expect(lib).not.toContain(`href: "${href}"`);
    }
  });

  it("pins the preview quick chips", () => {
    expect(SEARCH_QUICK_CHIPS).toEqual(["Neeraj Chopra", "ISL", "Asian Games", "Lakshya Sen"]);
  });

  it("maps routes to the active tab", () => {
    expect(tabKeyForLocation("/")).toBe("home");
    expect(tabKeyForLocation("/events")).toBe("events");
    expect(tabKeyForLocation("/events/sport/badminton")).toBe("events");
    expect(tabKeyForLocation("/news")).toBe("news");
    expect(tabKeyForLocation("/news/some-story")).toBe("news");
    // Match Centre is the News submenu on desktop: News lights.
    expect(tabKeyForLocation("/match-centre")).toBe("news");
    // Panel destinations light Menu.
    expect(tabKeyForLocation("/legacy")).toBe("menu");
    expect(tabKeyForLocation("/india-sports-vision-2030")).toBe("menu");
    expect(tabKeyForLocation("/next-major")).toBe("menu");
    expect(tabKeyForLocation("/games/ahmedabad-2030")).toBe("menu");
    expect(tabKeyForLocation("/fan-zone")).toBe("menu");
    expect(tabKeyForLocation("/polls")).toBe("menu");
    expect(tabKeyForLocation("/schedule")).toBe("menu");
    // Anything else lights nothing (indicator fades out). /medals is
    // removed (server 301s it to /legacy), so it lights nothing.
    expect(tabKeyForLocation("/medals")).toBeNull();
    expect(tabKeyForLocation("/athletes/neeraj-chopra")).toBeNull();
    expect(tabKeyForLocation("/admin")).toBeNull();
  });
});

describe("v1.4.203 tab bar — component wiring", () => {
  const mobile = () => read("client/src/components/tab-bar.tsx");

  it("renders dock, backdrop, panel and tablist with preview structure", () => {
    const m = mobile();
    expect(m).toContain('data-testid="tabbar-dock"');
    expect(m).toContain('data-testid="tabbar-backdrop"');
    expect(m).toContain('data-testid="tabbar-menu-panel"');
    expect(m).toContain('role="tablist"');
    expect(m).toContain('aria-label="Main"');
    expect(m).toContain("mi-203-indicator");
    expect(m).toContain("translateX(${Math.max(activeIndex, 0) * 100}%)");
    // Mobile only; desktop keeps the top nav.
    expect(m).toContain('className="lg:hidden"');
  });

  it("wires shrink-on-scroll through the lib rule, rAF-throttled and passive", () => {
    const m = mobile();
    expect(m).toContain("dockCompact(s.compact, y, s.lastY, s.overlaysOpen)");
    expect(m).toContain("requestAnimationFrame");
    expect(m).toContain('{ passive: true }');
    expect(m).toContain('compact && !overlaysOpen && "compact"');
    expect(m).toContain('menuOpen && "menu-open"');
  });

  it("menu panel: six rows + real theme switch (Search/Lite rows removed §205)", () => {
    const m = mobile();
    expect(m).toContain("MENU_ITEMS.map");
    expect(m).not.toContain("SECONDARY_ITEMS.map");
    expect(m).not.toContain("mi-203-more");
    expect(m).not.toContain('data-testid="tabmenu-search"');
    expect(m).toContain('data-testid="tabmenu-theme"');
    expect(m).not.toContain('data-testid="button-lite"');
    // The switch drives the real prefs, not preview-local state.
    expect(m).toContain('setTheme(isLight ? "dark" : "light")');
    expect(m).not.toContain("setLite(!lite)");
    expect(m).toContain("aria-pressed={isLight}");
    expect(m).not.toContain("aria-checked={lite}");
    // Panel items leave the tab order while the panel is closed.
    expect(m).toContain("tabIndex={panelTabIndex}");
    // Preview panel copy (theme sub adapted: site, not preview).
    expect(m).toContain("Light mode");
    expect(m).toContain("Switch the site theme");
    expect(m).not.toContain("Athletes, sports, pages");
  });

  it("animated icons: pop + draw-on hooks on the preview paths", () => {
    const m = mobile();
    expect(m).toContain('className="draw"');
    expect(m).toContain('pop?.key === item.key && "pop"');
    // Preview tab icon paths, verbatim.
    expect(m).toContain('d="M4 11.5L12 4l8 7.5"');
    expect(m).toContain('d="M4.5 7h15"');
    expect(m).toContain('cx="11" cy="11" r="6.5"');
  });

  it("the drawer, FAB, long-press and hamburger stay gone", () => {
    const m = mobile();
    const app = read("client/src/App.tsx");
    const site = read("client/src/components/site.tsx");
    for (const gone of ["MobileDrawer196", "fab-quick-menu", "LONG_PRESS", "drawerOpen", "mi-196-drawer"]) {
      expect(m).not.toContain(gone);
      expect(app).not.toContain(gone);
    }
    expect(site).not.toContain('data-testid="header-menu-button"');
    expect(fs.existsSync(path.resolve(ROOT, "client/src/components/mobile-nav.tsx"))).toBe(false);
  });
});

describe("v1.4.203 tab bar — preview CSS values", () => {
  const css = () => read("client/src/components/tab-bar-203.css");

  it("ports the preview glass, geometry and timings verbatim", () => {
    const c = css();
    expect(c).toContain("@media (max-width: 1023px)");
    expect(c).toContain("--tb-glass: rgba(13, 20, 40, 0.72)");
    expect(c).toContain("--tb-glass-line: rgba(255, 255, 255, 0.14)");
    expect(c).toContain("--tb-saffron: #ff9933");
    expect(c).toContain("bottom: calc(14px + env(safe-area-inset-bottom, 0px))");
    expect(c).toContain("width: min(398px, 100%)");
    expect(c).toContain("border-radius: 30px");
    expect(c).toContain("backdrop-filter: blur(20px) saturate(1.5)");
    expect(c).toContain("box-shadow: 0 18px 44px rgba(0, 0, 0, 0.45), 0 2px 10px rgba(0, 0, 0, 0.3)");
    expect(c).toContain("transition: width 0.32s cubic-bezier(0.32, 0.72, 0.24, 1)");
    // Compact state.
    expect(c).toContain("width: min(308px, 86%)");
    expect(c).toContain("transform: translateY(4px)");
    // Menu-open state.
    expect(c).toContain("border-radius: 28px");
    expect(c).toContain("transition: max-height 0.38s cubic-bezier(0.32, 0.72, 0.24, 1), opacity 0.25s ease");
    // Indicator.
    expect(c).toContain("width: calc((100% - 16px) / 5)");
    expect(c).toContain("linear-gradient(180deg, rgba(255, 153, 51, 0.28), rgba(255, 153, 51, 0.16))");
    expect(c).toContain("border: 1px solid rgba(255, 153, 51, 0.35)");
    // Backdrop.
    expect(c).toContain("background: rgba(3, 5, 12, 0.55)");
  });

  it("ports the search sheet geometry and the light tokens", () => {
    const c = css();
    expect(c).toContain("width: min(430px, 100%)");
    expect(c).toContain("border-radius: 26px 26px 0 0");
    expect(c).toContain("backdrop-filter: blur(22px) saturate(1.5)");
    expect(c).toContain("max-height: 82dvh");
    expect(c).toContain("padding: 10px 18px calc(20px + env(safe-area-inset-bottom, 0px))");
    expect(c).toContain(':root[data-theme="light"] .mi-203-dock');
    expect(c).toContain("--tb-glass: rgba(255, 255, 255, 0.78)");
    expect(c).toContain("--tb-ink: #101a33");
  });

  it("respects reduced motion and hides everything on desktop", () => {
    const c = css();
    expect(c).toContain("@media (prefers-reduced-motion: reduce)");
    expect(c).toContain("animation-duration: 0.01ms !important");
    expect(c).toContain("@media (min-width: 1024px)");
    const desktop = c.slice(c.indexOf("@media (min-width: 1024px)"));
    expect(desktop).toContain(".mi-203-dock");
    expect(desktop).toContain(".mi-203-grab");
    expect(desktop).toContain("display: none");
  });
});

describe("v1.4.203 — search sheet wiring", () => {
  it("UnifiedSearch gains the sheet chrome; the real engine is untouched", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain("mi-203-sheet");
    expect(us).toContain("mi-203-search-backdrop");
    expect(us).toContain("mi-203-grab");
    expect(us).toContain("SEARCH_QUICK_CHIPS");
    expect(us).toContain("search-quick-");
    // Swipe-down to close past the preview's 70px.
    expect(us).toContain("if (g.dy > 70) onClose()");
    // Real search logic untouched.
    expect(us).toContain("onKeyDown={onInputKeyDown}");
    expect(us).toContain("handleSelect");
    expect(us).toContain("PEOPLE");
    expect(us).toContain("ARTICLES");
    // No preview static list shipped.
    expect(us).not.toContain("Indian Women's League\", k:");
  });

  it("footer clears the taller tab bar below lg only", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).toContain('<footer className="site mi-site-v18 pb-[96px] lg:pb-0">');
  });

  it("consent banner sits above the dock so its buttons are never blocked by the pill", () => {
    const cmp = read("client/src/components/cmp-banner.tsx");
    expect(cmp).toContain("fixed inset-x-0 bottom-0 z-[65]");
  });
});

describe("v1.4.203 — PATCH_NOTES stays cumulative", () => {
  it("keeps the §203 header in the cumulative history", () => {
    const notes = read("PATCH_NOTES.md");
    expect(notes).toContain("## §203.0 What changed (summary)");
    expect(notes).toContain("## §202.0 What changed (summary)");
    expect(notes).toContain("## §201.0 What changed (summary)");
    expect(notes).toContain("tab-bar-preview");
  });
});
