/**
 * v1.4.41 — Legacy first, Events second in the site menus (Aman, 18 Nov 2026),
 * REORDERED by v1.4.78 (Aman, 22 Nov 2026): Next Major first, Fun second,
 * REORDERED by v1.4.80 (Aman, 22 Nov 2026): Legacy, Events, News, Vision2030,
 * Next Major, Fun.
 *
 * What is pinned (v1.4.80 order):
 * - Primary header nav order: Legacy, Events, News, Vision2030, Next Major,
 *   Fun. Labels, hrefs and testids are unchanged — only the order
 *   moved (nav-legacy still points at /legacy, nav-events at /events).
 * - Footer nav order: Legacy, Events, News, Vision2030, Next Major, Fun,
 *   Sporting Nation, Privacy Policy, Contact, Data Sources.
 *   Aman's reorder covers the header nav, the footer nav and the mobile
 *   top 8.
 * - Footer tag line reads "Legacy · Events · News · Vision2030 · Next Major · Fun".
 * - v1.4.74 updates: "Vision2030" is canonical — it means the Vision 2030
 *   document (/india-sports-vision-2030) everywhere, and the hub is
 *   labelled "Sporting Nation" (/sporting-nation). The mobile "More"
 *   sheet's Top Destinations grid is genuinely 8 now, led by Legacy,
 *   with Events second, Next Major third and Fan Zone fourth, and
 *   "Events 2026" is relabelled "Events 2026–27"; /road-to-la-2028 drops
 *   out of the top 8 (the route stays, reachable from the Next Major
 *   page). The bottom tab bar itself (Home / Results / News / Search /
 *   More) still contains neither Events nor Legacy.
 * - v1.4.197 (Aman, 9 Dec 2026, "Remove 1,2,3"): the Top Destinations
 *   grid is gone from the mobile drawer; the drawer menu keeps the
 *   order (Legacy first) and the pill is unchanged.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

function section(src: string, startMarker: string, endMarker: string) {
  const s = src.indexOf(startMarker);
  expect(s).toBeGreaterThanOrEqual(0);
  const e = src.indexOf(endMarker, s);
  expect(e).toBeGreaterThan(s);
  return src.slice(s, e);
}

function assertOrder(block: string, markers: string[]) {
  let prev = -1;
  for (const m of markers) {
    const i = block.indexOf(m);
    expect(i, `missing marker ${m}`).toBeGreaterThan(prev);
    prev = i;
  }
}

describe("v1.4.41 menus, reordered v1.4.80: Legacy, Events, News, Vision2030, Next Major, Fun", () => {
  it("orders the primary nav Legacy, Events, News, Vision2030, Next Major, Fun", () => {
    const tsx = read("client/src/components/site.tsx");
    const nav = section(tsx, '<nav className="primary"', "</nav>");
    assertOrder(nav, [
      'data-testid="nav-legacy"',
      'data-testid="nav-events"',
      'data-testid="nav-news"',
      "Vision2030 <span",
      'data-testid="nav-next-major"',
      "Fun <span",
    ]);
    // Labels, hrefs and testids are unchanged — only the order moved.
    // (v1.4.74 adds an is-active className after the testid.)
    expect(nav).toContain('<Link href="/legacy" data-testid="nav-legacy"');
    expect(nav).toContain('<Link href="/events" data-testid="nav-events"');
    // v1.4.194: News is a dropdown now — the /news link lives inside
    // it (nav-news-latest), and nav-news is on the summary.
    expect(nav).toContain('<Link href="/news" data-testid="nav-news-latest"');
    expect(nav).toContain('<Link href="/next-major" data-testid="nav-next-major"');
  });

  it("orders the footer nav Legacy, Events, News, Vision2030, Next Major, Fun, Sporting Nation, Privacy, Contact, Data Sources", () => {
    const tsx = read("client/src/components/site.tsx");
    const nav = section(tsx, '<nav aria-label="Footer">', "</nav>");
    assertOrder(nav, [
      '<Link href="/legacy">Legacy</Link>',
      '<Link href="/events">Events</Link>',
      '<Link href="/news">News</Link>',
      '<Link href="/india-sports-vision-2030">Vision2030</Link>',
      '<Link href="/next-major">Next Major</Link>',
      '<Link href="/fan-zone">Fun</Link>',
      '<Link href="/sporting-nation">Sporting Nation</Link>',
      '<Link href="/privacy">Privacy Policy</Link>',
      '<Link href="/contact">Contact</Link>',
      '<Link href="/about/sources">Data Sources</Link>',
    ]);
  });

  it("updates the footer tag line to lead with Legacy", () => {
    const tsx = read("client/src/components/site.tsx");
    expect(tsx).toContain("Legacy · Events · News · Vision2030 · Next Major · Fun");
    expect(tsx).not.toContain("Events · Legacy · News · Vision2030 · Fun");
  });

  it("v1.4.197 removes the Top Destinations grid; the mobile menu keeps Legacy first (v1.4.203: tab-bar panel)", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    // v1.4.203: the floating tab bar (Home / Events / News / Search /
    // Menu) replaces the v1.4.196 pill + drawer — Live and More stay
    // gone, Match Centre and Fun move into the menu panel. Legacy
    // still has no tab; it leads the panel's six rows.
    const lib = read("client/src/lib/tab-bar-203.ts");
    const tabItems = section(lib, "export const TAB_ITEMS", "export interface MenuItem");
    for (const t of ["tab-home", "tab-events", "tab-news", "tab-search", "tab-menu"]) {
      expect(tabItems).toContain(`testid: "${t}"`);
    }
    expect(tabItems).not.toContain('testid: "tab-match-centre"');
    expect(tabItems).not.toContain('testid: "tab-fun"');
    expect(tabItems).not.toContain('href: "/legacy"');
    expect(mobile).toContain("data-testid={item.testid}");
    expect(mobile).not.toContain('data-testid="tab-live"');
    expect(mobile).not.toContain('data-testid="tab-more"');
    // v1.4.197 (Aman, "Remove 1,2,3"): the Top 8 grid is gone from
    // the drawer — no TOP_8_DESTINATIONS literal, no "Top Destinations"
    // heading, no top8-* testids, no expandable tiles.
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain("Top Destinations");
    expect(mobile).not.toContain("ExpandableTile");
    expect(mobile).not.toContain("top8-");
    expect(mobile).not.toContain("nextMajorOpen");
    // The tab-bar panel is the only menu list left: Legacy first,
    // then Events, News, Vision2030, Next Major, Fun (Match Centre
    // in the secondary grid). /fan-zone has exactly one home in the
    // mobile nav (the panel's Fun row); the grid is gone. Legacy
    // keeps its panel entry.
    expect(mobile.match(/href: "\/fan-zone"/g)).toHaveLength(1);
    expect(mobile).toContain('testid: "tabmenu-legacy"');
    expect(mobile).toContain('testid: "tabmenu-next-major"');
    expect(mobile).toContain('testid: "tabmenu-fun"');
  });
});
