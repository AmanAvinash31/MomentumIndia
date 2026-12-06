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
    expect(nav).toContain('<Link href="/news" data-testid="nav-news"');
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

  it("leaves the mobile tab bar untouched; the Top Destinations grid is genuinely 8, led by Legacy with Events second, Next Major third and Fan Zone fourth", () => {
    const mobile = read("client/src/components/mobile-nav.tsx");
    // Bottom tab bar: Home, Results, News, Search, More — neither Events
    // nor Legacy appears in it. Scope the check to the tab bar (before the
    // More sheet), because the sheet's grid now lists Legacy first.
    const tabBar = section(mobile, 'aria-label="Mobile Bottom Navigation"', "{/* \"More\" Bottom Sheet Dialog */}");
    expect(tabBar).toContain('data-testid="tab-home"');
    expect(tabBar).toContain('data-testid="tab-results"');
    expect(tabBar).toContain('data-testid="tab-news"');
    expect(tabBar).not.toContain('href="/legacy"');
    expect(tabBar).not.toContain('href="/events"');
    // TOP_8_DESTINATIONS (v1.4.82): 8 entries — the six menu items in
    // Aman's menu order (Legacy, Events, News, Vision2030, Next Major,
    // Fan Zone), then Match Centre and Schedule. Domestic Leagues and
    // Where to Watch drop out (routes stay, linked from /explore,
    // /guide and /agent); /road-to-la-2028 stays out (redirected to
    // /next-major in v1.4.102).
    const grid = section(mobile, "TOP_8_DESTINATIONS", "];");
    const hrefs = [...grid.matchAll(/href: "([^"]+)"/g)].map(m => m[1]);
    expect(hrefs).toHaveLength(8);
    expect(hrefs[0]).toBe("/legacy");
    expect(hrefs[1]).toBe("/events");
    expect(hrefs[2]).toBe("/news");
    expect(hrefs[3]).toBe("/india-sports-vision-2030");
    expect(hrefs[4]).toBe("/next-major");
    expect(hrefs[5]).toBe("/fan-zone");
    expect(hrefs[6]).toBe("/match-centre");
    expect(hrefs[7]).toBe("/schedule");
    expect(grid).not.toContain('"/road-to-la-2028"');
    expect(grid).not.toContain('"/leagues"');
    expect(grid).not.toContain('"/watch"');
    // /fan-zone has one home (the top 8), not the accordion.
    expect(mobile.match(/href: "\/fan-zone"/g)).toHaveLength(1);
    expect(grid).toContain('title: "Events 2026–27"');
    expect(grid).not.toContain('title: "Events 2026"');
  });
});
