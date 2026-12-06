/**
 * Patch v1.4.166 (on v1.4.165) — Archives menu item.
 *
 * Aman, 2 Dec 2026 ~07:50 SGT: "Park the 2 new pages asian games and
 * commonwealth games under new menu item archives/2026/". His call
 * 2 Dec ~07:51 SGT: menu only — keep the URLs, list them under
 * Archives → 2026. So: a new top-level "Archives" menu item, at the
 * end of the menu (after Fun), with a "2026" year group listing the
 * two 2026 Games recaps. No route changes, no redirects, no page
 * changes. Future years add another year group under the same item.
 *
 * Desktop: same native <details> dropdown pattern as Next Major
 * (click to open; hover opens on fine-pointer devices only), with a
 * drop-right panel because Archives sits at the right edge.
 * Mobile: the same expand-in-place tile pattern as Next Major, in
 * its own section below the Top Destinations grid — the top 8 stays
 * genuinely 8. The Next Major tile is refactored to share the
 * ExpandableTile component; its behaviour is unchanged.
 *
 * What is pinned:
 * - PATCH_NOTES stays cumulative (166 header on top, 165/164/163
 *   history below — 163 keeps its SPACE spelling).
 * - Desktop nav order: Legacy, Events, News, Vision2030, Next Major,
 *   Fun, Archives — and Archives is a dropdown with a "2026" group
 *   holding exactly the two Games links with the exact URLs.
 * - No existing menu title changed; the footer nav and foot-tag are
 *   untouched (they still list the six original titles).
 * - Mobile: ARCHIVES_SUBS lives outside the TOP_8 literal; the top 8
 *   still holds exactly the same 8 hrefs in order; the Archives tile
 *   expands to the same two links under a "2026" group.
 * - No new route: App.tsx gains no /archives route.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const NOTES = () => read("PATCH_NOTES.md");
const SITE = () => read("client/src/components/site.tsx");
const MOBILE = () => read("client/src/components/mobile-nav.tsx");
const CSS = () => read("client/src/mi-site-v18.css");

/** The header <nav className="primary"> block. */
const NAV = () => {
  const site = SITE();
  return site.slice(site.indexOf('<nav className="primary"'), site.indexOf("</nav>", site.indexOf('<nav className="primary"')));
};

/** The TOP_8_DESTINATIONS literal in the mobile nav. */
const TOP8 = () => {
  const mobile = MOBILE();
  return mobile.slice(mobile.indexOf("TOP_8_DESTINATIONS"), mobile.indexOf("];", mobile.indexOf("TOP_8_DESTINATIONS")));
};

describe("v1.4.166 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.166 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.167: the 166 header is history now (contains, not startsWith).
    expect(notes).toContain("# PATCH_NOTES — v1.4.166 (on v1.4.165)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.165 (on v1.4.164)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.164 (on v1.4.163)");
    // The v1.4.163 header is spelled with a SPACE, not an underscore.
    expect(notes).toContain("# PATCH NOTES — v1.4.163 (on v1.4.162)");
  });
});

describe("v1.4.166 — desktop: Archives dropdown at the end of the menu", () => {
  it("menu order is Legacy, Events, News, Vision2030, Next Major, Fun, Archives", () => {
    const nav = NAV();
    const order = [
      'data-testid="nav-legacy"',
      'data-testid="nav-events"',
      'data-testid="nav-news"',
      "Vision2030 <span",
      'data-testid="nav-next-major"',
      "Fun <span",
      'data-testid="nav-archives-drop"',
    ];
    let prev = -1;
    for (const m of order) {
      const i = nav.indexOf(m);
      expect(i, `missing marker ${m}`).toBeGreaterThan(prev);
      prev = i;
    }
    // Archives is the last item in the nav.
    expect(nav.lastIndexOf('data-testid="nav-archives-drop"')).toBeGreaterThan(nav.lastIndexOf("Fun <span"));
  });

  it("Archives is a dropdown with a 2026 group holding exactly the two Games links", () => {
    const nav = NAV();
    expect(nav).toContain('data-testid="nav-archives-drop"');
    expect(nav).toContain("archivesActive");
    expect(SITE()).toContain('const archivesActive = isActive("/games/asian-games/aichi-nagoya-2026") || isActive("/games/commonwealth-games/glasgow-2026")');
    expect(nav).toContain("Archives <span");
    // The year group label, then the two links with exact URLs.
    expect(nav).toContain('<p className="drop-cat">2026</p>');
    expect(nav).toContain('<Link href="/games/asian-games/aichi-nagoya-2026" data-testid="nav-archives-aichi">Aichi-Nagoya 2026 Asian Games');
    expect(nav).toContain('<Link href="/games/commonwealth-games/glasgow-2026" data-testid="nav-archives-glasgow">Glasgow 2026 Commonwealth Games');
    // Right-edge panel (Archives is last, like Fun) + hover behaviour.
    expect(nav).toContain('<div className="drop-panel drop-right">\n              <p className="drop-cat">2026</p>');
    expect(nav).toContain("(hover: hover) and (pointer: fine)");
  });

  it("no existing menu title changed and the footer is untouched", () => {
    const site = SITE();
    expect(site).toContain('<Link href="/legacy" data-testid="nav-legacy"');
    expect(site).toContain('<Link href="/events" data-testid="nav-events"');
    expect(site).toContain('<Link href="/news" data-testid="nav-news"');
    expect(site).toContain("Vision2030 <span");
    expect(site).toContain('data-testid="nav-next-major-drop"');
    expect(site).toContain("Fun <span");
    // Footer nav and foot-tag still list the six original titles only.
    expect(site).toContain('<Link href="/next-major">Next Major</Link>');
    expect(site).toContain('<Link href="/fan-zone">Fun</Link>');
    expect(site).toContain("Legacy · Events · News · Vision2030 · Next Major · Fun");
    expect(site).not.toContain('href="/archives"');
    expect(site).not.toContain("Archives ·");
  });

  it("the Archives icon has its own navy gradient", () => {
    expect(CSS()).toContain(".nav-ico--archives{background:radial-gradient(circle at 32% 28%,var(--mi-navy-soft) 0%,var(--mi-chakra) 42%,var(--mi-navy) 78%,var(--mi-navy-deep) 100%)}");
  });

  it("the 7-item header fits: compacted desktop spacing + narrower search pill", () => {
    // Rendered-check fix (see §166.5): with 6 items the nav had only
    // ~33px spare, so the 7th item overflowed under the search pill at
    // every desktop width. The desktop header is compacted just
    // enough for 7 items; the ≤1024px strip and mobile sheet are
    // untouched (their rules override these).
    const css = CSS();
    expect(css).toContain(".header-in{display:flex;align-items:center;gap:12px;");
    expect(css).toContain("gap:5px;padding:6px 7px 6px 6px;font-size:.92rem;");
    expect(css).toContain(".nav-ico{width:28px;height:28px;");
    expect(css).toContain("@media(max-width:1340px)");
    expect(SITE()).toContain("h-9 w-44 flex-none");
    expect(SITE()).not.toContain("h-9 w-56 flex-none");
  });

  it("no new route: App.tsx gains no /archives route", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain("/archives");
    expect(app).toContain('path="/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('path="/games/commonwealth-games/glasgow-2026"');
  });
});

describe("v1.4.166 — mobile: Archives tile below the Top 8", () => {
  it("the top 8 stays genuinely 8, in the same order", () => {
    const grid = TOP8();
    const hrefs = [...grid.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toHaveLength(8);
    expect(hrefs).toEqual([
      "/legacy",
      "/events",
      "/news",
      "/india-sports-vision-2030",
      "/next-major",
      "/fan-zone",
      "/match-centre",
      "/schedule",
    ]);
    expect(grid).not.toContain("archives");
    expect(grid).not.toContain("Archives");
  });

  it("ARCHIVES_SUBS lives outside the TOP_8 literal with exactly the two Games links", () => {
    const mobile = MOBILE();
    expect(mobile).toContain("ARCHIVES_SUBS");
    const subs = mobile.slice(mobile.indexOf("ARCHIVES_SUBS"), mobile.indexOf("];", mobile.indexOf("ARCHIVES_SUBS")));
    expect(subs).toContain('href: "/games/asian-games/aichi-nagoya-2026"');
    expect(subs).toContain('title: "Aichi-Nagoya 2026 Asian Games"');
    expect(subs).toContain('testid: "more-archives-aichi"');
    expect(subs).toContain('href: "/games/commonwealth-games/glasgow-2026"');
    expect(subs).toContain('title: "Glasgow 2026 Commonwealth Games"');
    expect(subs).toContain('testid: "more-archives-glasgow"');
  });

  it("the icon shim exports Archive (the tile icon)", () => {
    const shim = read("client/src/lib/lucide-icons.ts");
    expect(shim).toContain('import Archive from "lucide-react/dist/esm/icons/archive.js"');
    expect(shim).toContain("  Archive,");
  });

  it("the Archives tile expands in place under a 2026 group, sharing the Next Major pattern", () => {
    const mobile = MOBILE();
    // Shared expandable-tile component, wired to the button testid.
    expect(mobile).toContain("function ExpandableTile");
    expect(mobile).toContain("data-testid={buttonTestid}");
    // Next Major tile still uses it (same testid as before).
    expect(mobile).toContain('buttonTestid="top8-next-major"');
    // Archives tile: own section below the grid, 2026 group label.
    expect(mobile).toContain('buttonTestid="more-archives"');
    expect(mobile).toContain('groupLabel="2026"');
    expect(mobile).toContain('d={ARCHIVES_TILE}');
    expect(mobile).toContain('title: "Archives"');
    expect(mobile).toContain("archivesOpen");
    expect(mobile).toContain("setArchivesOpen(false)");
  });
});
