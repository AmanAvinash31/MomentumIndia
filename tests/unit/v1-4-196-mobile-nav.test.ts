/**
 * v1.4.196 — mobile nav port (Worker C), updated for v1.4.203.
 *
 * v1.4.196 ported the approved standalone preview: floating pill,
 * shrinking header + collapsing page title, push-over drawer,
 * search bottom sheet, + FAB quick menu, 500ms long-press
 * shortcuts, board-tab swipe. v1.4.203 (approved tab-bar preview)
 * replaced the pill + FAB + long-press + drawer with the five-slot
 * tab bar whose Menu tab expands the pill into the menu panel
 * (pinned in tests/unit/v1-4-203-tab-bar.test.ts).
 *
 * What is pinned here now:
 * - surviving lib logic: swipe direction -> tab index, header
 *   shrink threshold, mini-title rule; the removed 196 exports
 *   (pill items, quick menu, long-press, drawer width) stay gone.
 * - the destinations the FAB/long-press/drawer carried kept a
 *   mobile home in the tab-bar panel's "More" grid until
 *   v1.4.204 removed that grid at Aman's ask.
 * - shrinking header + mini-title, collapsing page titles,
 *   board-tab swipe, search-sheet class, 84px bottom clearance.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  SWIPE_MIN_PX,
  SCROLL_SHRINK_PX,
  swipeNextTabIndex,
  miniTitleForLocation,
} from "../../client/src/lib/mobile-nav-196";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
function section(src: string, startMarker: string, endMarker: string) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + startMarker.length);
  return src.slice(a, b === -1 ? undefined : b);
}

describe("v1.4.196 mobile nav — surviving lib logic", () => {
  it("pins the surviving timing/geometry constants; the removed ones stay removed", () => {
    expect(SWIPE_MIN_PX).toBe(50);
    expect(SCROLL_SHRINK_PX).toBe(24);
    const lib = read("client/src/lib/mobile-nav-196.ts");
    expect(lib).not.toContain("LONG_PRESS_MS");
    expect(lib).not.toContain("DRAWER_WIDTH_PX");
    expect(lib).not.toContain("PILL_ITEMS");
    expect(lib).not.toContain("QUICK_MENU_ACTIONS");
    expect(lib).not.toContain("LONG_PRESS_SHORTCUTS");
    expect(lib).not.toContain("pillKeyForLocation");
  });

  it("swipes board tabs left->next, right->previous, only past 50px and only when horizontal dominates", () => {
    expect(swipeNextTabIndex(0, 5, -80, 5)).toBe(1);
    expect(swipeNextTabIndex(2, 5, 80, 5)).toBe(1);
    // Too short, or vertical-dominant: no swipe.
    expect(swipeNextTabIndex(0, 5, -50, 0)).toBeNull();
    expect(swipeNextTabIndex(0, 5, -30, 0)).toBeNull();
    expect(swipeNextTabIndex(0, 5, -80, 90)).toBeNull();
    // At the ends there is nowhere to go.
    expect(swipeNextTabIndex(4, 5, -80, 0)).toBeNull();
    expect(swipeNextTabIndex(0, 5, 80, 0)).toBeNull();
  });

  it("shortens the header mini-title per route", () => {
    expect(miniTitleForLocation("/", "The Momentum India | Indian Sports, Live Scores & Records")).toBe("Home");
    expect(miniTitleForLocation("/match-centre", "What happened. What is next.")).toBe("Match Centre");
    expect(miniTitleForLocation("/fan-zone", "Fan zone")).toBe("Fun Zone");
    expect(miniTitleForLocation("/legacy", "Legacy")).toBe("Legacy");
  });
});

describe("v1.4.196 mobile nav — components after v1.4.203", () => {
  it("renders the tab bar with the preview testids and no trace of the old tab bar, pill or drawer", () => {
    const mobile = read("client/src/components/tab-bar.tsx");
    const lib = read("client/src/lib/tab-bar-203.ts");
    // The tab testids live in TAB_ITEMS (lib) and are wired in with
    // data-testid={item.testid}.
    for (const t of ["tab-home", "tab-events", "tab-news", "tab-search", "tab-menu"]) {
      expect(lib).toContain(`testid: "${t}"`);
    }
    expect(mobile).toContain("data-testid={item.testid}");
    expect(mobile).not.toContain('data-testid="tab-live"');
    expect(mobile).not.toContain('data-testid="tab-more"');
    expect(mobile).not.toContain("MobileDrawer196");
    expect(mobile).not.toContain("MobileNav196");
    expect(mobile).toContain("MobileTabBar");
    // No live implication anywhere (v1.4.75 rule survives the port).
    expect(mobile).not.toContain("animate-ping");
    expect(mobile).not.toContain("bg-emerald-500");
    // The old component file is deleted outright.
    expect(fs.existsSync(path.resolve(ROOT, "client/src/components/mobile-nav.tsx"))).toBe(false);
  });

  it("v1.4.197 removes the three drawer blocks; v1.4.203 removes the drawer itself — menu, search and toggles live in the panel", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain("Top Destinations");
    expect(mobile).not.toContain("LIVE_SUBS");
    expect(mobile).not.toContain("NEWS_SUBS");
    expect(mobile).not.toContain("NEXT_MAJOR_SUBS");
    expect(mobile).not.toContain("ARCHIVES_TILE");
    expect(mobile).not.toContain("ARCHIVES_SUBS");
    expect(mobile).not.toContain("ACCORDION_GROUPS");
    expect(mobile).not.toContain("ExpandableTile");
    expect(mobile).not.toContain("more-archives");
    expect(mobile).not.toContain("top8-");
    expect(mobile).not.toContain("nextMajorOpen");
    expect(mobile).not.toContain("liveOpen");
    expect(mobile).not.toContain("archivesOpen");
    expect(mobile).not.toContain("newsOpen");
    expect(mobile).not.toContain("openAccordions");
    // The panel menu: preview order, real routes. Testids live in
    // MENU_ITEMS and are wired in with data-testid={m.testid}.
    for (const t of ["tabmenu-legacy", "tabmenu-events", "tabmenu-news", "tabmenu-vision", "tabmenu-next-major", "tabmenu-fun"]) {
      expect(mobile).toContain(`testid: "${t}"`);
    }
    expect(mobile).toContain("data-testid={m.testid}");
    // v1.4.205: the panel's Search and Lite mode rows are removed
    // (Aman: "Remove the search and one lite mode from Menu").
    expect(mobile).not.toContain('data-testid="tabmenu-search"');
    expect(mobile).toContain('data-testid="tabmenu-theme"');
    expect(mobile).not.toContain('data-testid="button-lite"');
    // The header hamburger is gone with the drawer.
    expect(read("client/src/components/site.tsx")).not.toContain('data-testid="header-menu-button"');
    expect(read("client/src/App.tsx")).not.toContain("MobileDrawer196");
    expect(read("client/src/App.tsx")).toContain("MobileTabBar");
  });

  it("removes the long-press, the FAB quick menu and the pop cards; secondary destinations removed from the panel v1.4.204", () => {
    const mobile = read("client/src/components/tab-bar.tsx");
    const lib = read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain("LONG_PRESS_MS");
    expect(mobile).not.toContain("lpFired");
    expect(mobile).not.toContain('data-testid="fab-quick-menu"');
    expect(mobile).not.toContain("QUICK_MENU_ACTIONS");
    expect(mobile).not.toContain("LONG_PRESS_SHORTCUTS");
    // FAB destinations: This week -> /events (tab, kept), Search
    // -> the sheet. Live now -> /match-centre, Medal tally ->
    // /medals and long-press Calendar -> /schedule sat in the
    // panel's "More" secondary grid in v1.4.203; v1.4.204 removed
    // that grid at Aman's ask, so those secondary entries (and
    // Ahmedabad 2030's) are gone from the mobile nav.
    expect(lib).toContain('href: "/events"');
    for (const href of ["/match-centre", "/medals", "/schedule", "/games/ahmedabad-2030"]) {
      expect(lib).not.toContain(`href: "${href}"`);
    }
    for (const t of ["tabmenu-match-centre", "tabmenu-medals", "tabmenu-schedule", "tabmenu-ahmedabad"]) {
      expect(lib).not.toContain(`testid: "${t}"`);
    }
    expect(lib).not.toContain("SECONDARY_ITEMS");
    expect(mobile).not.toContain("mi-203-more");
  });

  it("keeps the shrinking-header CSS in mobile-nav-196.css; drawer/pill/FAB rules are gone", () => {
    const css = read("client/src/components/mobile-nav-196.css");
    expect(css).toContain("@media (max-width: 1023px)");
    expect(css).toContain("hsl(var(--gold))");
    expect(css).toContain("body.scrolled .mi-site-v18 .header-in");
    expect(css).toContain("min-height: 46px");
    expect(css).toContain("padding-top: 1px");
    expect(css).toContain("font-size: 0.95rem");
    expect(css).toContain("position: absolute");
    expect(css).toContain('body.scrolled .mi-site-v18 [data-testid="button-search"]');
    expect(css).toContain("#mc-board-tabs.mc-tabs-row");
    expect(css).toContain("user-select: none");
    // Removed with the drawer/pill/FAB (v1.4.203).
    expect(css).not.toContain(".mi-196-drawer");
    expect(css).not.toContain(".mi-196-pill");
    expect(css).not.toContain(".mi-196-fab");
    expect(css).not.toContain(".mi-196-pop-card");
    expect(css).not.toContain(".mi-196-page");
    expect(css).not.toContain(".mi-196-menu-btn");
    expect(css).not.toContain("translateX(280px)");
    expect(css).not.toContain("@keyframes");
    // Nothing was added to the files the task forbids touching.
    expect(read("client/src/pages/match-centre.css")).not.toContain("mi-196");
    expect(read("client/src/index.css")).not.toContain("mi-196");
  });

  it("the App Shell carries no drawer state; the tab bar owns the menu", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain("MobileTabBar");
    expect(app).not.toContain("MobileDrawer196");
    expect(app).not.toContain("MobileNav196");
    expect(app).not.toContain("drawerOpen");
    expect(app).not.toContain("mi-196-page");
    expect(app).toContain('document.body.classList.toggle("scrolled"');
    expect(app).toContain("SCROLL_SHRINK_PX");
    expect(app).toContain("miniTitleForLocation");
  });

  it("the Header keeps the gold mini-title and loses the hamburger", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).not.toContain('data-testid="header-menu-button"');
    expect(site).not.toContain("mi-196-menu-btn");
    expect(site).toContain("mi-196-mini-title");
    expect(site).toContain("miniTitle?: string");
    // Logo, wordmark, tagline and menu titles are untouched.
    expect(site).toContain('data-testid="nav-legacy"');
    expect(site).toContain('data-testid="nav-events"');
    expect(site).toContain('data-testid="nav-news"');
    expect(site).toContain("Vision2030");
    expect(site).toContain("Next Major");
  });

  it("restyles UnifiedSearch as a bottom sheet on mobile without touching its logic", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain("mi-196-search-sheet");
    expect(us).toContain("mi-203-sheet");
    // Real search logic untouched: keyboard nav, result handling.
    expect(us).toContain("onKeyDown={onInputKeyDown}");
    expect(us).toContain('e.key === "Enter"');
    expect(us).toContain("handleSelect");
  });

  it("applies the collapsing title to Match Centre, home, events and news", () => {
    expect(read("client/src/pages/agent.tsx")).toContain('<h1 className="mi-196-collapse-title">What happened.');
    expect(read("client/src/pages/home.tsx")).toContain("mi-196-collapse-title");
    expect(read("client/src/pages/events.tsx")).toContain('<h1 className="mi-196-collapse-title">');
    expect(read("client/src/pages/news.tsx")).toContain("mi-196-collapse-title");
  });

  it("adds board-tab swipe to Match Centre without changing tab behaviour", () => {
    const agent = read("client/src/pages/agent.tsx");
    const tabs = section(agent, 'id="mc-board-tabs"', "</div>");
    expect(tabs).toContain("onPointerDown");
    expect(tabs).toContain("onPointerUp");
    expect(tabs).toContain("onPointerCancel");
    expect(tabs).toContain("Math.abs(dx) > 50");
    expect(tabs).toContain("Math.abs(dx) > Math.abs(dy)");
    expect(tabs).toContain("setBoardTab(BOARD_TABS[n][0])");
    // Tap behaviour is unchanged: the click handler still sets the tab.
    expect(agent).toContain("onClick={() => setBoardTab(k)}");
  });

  it("keeps the 84px bottom clearance (the tab bar clears it by measurement)", () => {
    expect(read("client/src/index.css")).toContain("padding-bottom: calc(5.25rem + env(safe-area-inset-bottom, 0px));");
  });
});
