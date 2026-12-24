/**
 * v1.4.194 (NAV half) — Match Centre as a submenu item under News
 * (Aman, 9 Dec 2026: "add it [Match Centre] as a sub menu item under
 * News"). Desktop header nav + mobile More-sheet Top 8 only; the
 * /match-centre page itself is the port worker's job, not this file's.
 *
 * What is pinned:
 * - Desktop: News is a native <details> dropdown (same pattern as
 *   Next Major / Archives), summary keeps the news icon, the "News"
 *   title and data-testid="nav-news"; the panel lists /news first
 *   ("Latest news") then /match-centre ("Match Centre"); News stays
 *   active-highlighted on /news AND on /match-centre.
 * - Mobile: the News tile in the Top 8 expands in place (same
 *   ExpandableTile pattern as Next Major / Live) to Latest news +
 *   Match Centre; the top 8 stays genuinely 8, same hrefs, same
 *   order; the Live tile, quick chips and bottom tab bar are
 *   untouched shortcuts, not duplicates of this menu placement.
 * - No other top-level menu title changed; footer untouched; no new
 *   route.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const SITE = () => read("client/src/components/site.tsx");
const MOBILE = () => read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");

/** The header <nav className="primary"> block. */
const NAV = () => {
  const site = SITE();
  return site.slice(site.indexOf('<nav className="primary"'), site.indexOf("</nav>", site.indexOf('<nav className="primary"')));
};

describe("v1.4.194 — desktop: News dropdown with Match Centre under it", () => {
  it("News is a <details> dropdown; the summary keeps the icon, title and nav-news testid", () => {
    const nav = NAV();
    expect(nav).toContain('data-testid="nav-news"');
    // The summary carries the testid (nav-news moved off the old plain
    // Link), the news icon, the word News and the chevron.
    expect(nav).toContain('<summary data-testid="nav-news"><span className="nav-ico nav-ico--news"');
    expect(nav).toContain("News <span");
    expect(nav).toContain('<span className="chev" aria-hidden="true">▾</span>');
    // The dropdown uses the shared one-open-at-a-time pattern.
    expect(nav).toContain('className={cn("nav-drop", newsActive && "is-active")} data-nav-drop');
    // Hover opens on fine-pointer devices only, like Next Major/Archives.
    expect(nav).toContain("(hover: hover) and (pointer: fine)");
  });

  it("the panel lists /news first, then /match-centre, with descriptions", () => {
    const nav = NAV();
    expect(nav).toContain('<p className="drop-cat">News &amp; results</p>');
    const newsAt = nav.indexOf('<Link href="/news" data-testid="nav-news-latest">Latest news');
    const mcAt = nav.indexOf('<Link href="/match-centre" data-testid="nav-news-match-centre">Match Centre');
    expect(newsAt).toBeGreaterThan(-1);
    expect(mcAt).toBeGreaterThan(newsAt);
    expect(nav).toContain('<span className="drop-sub">Momentum India Desk stories</span>');
    expect(nav).toContain('<span className="drop-sub">Results, fixtures &amp; the Desk board</span>');
  });

  it("News stays active-highlighted on /news AND on /match-centre", () => {
    expect(SITE()).toContain('const newsActive = isActive("/news") || isActive("/match-centre")');
  });

  it("top-level menu titles and order are unchanged: Legacy, Events, News, Vision2030, Next Major, Fun, Archives", () => {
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
    expect(nav).toContain('>Legacy</Link>');
    expect(nav).toContain('>Events</Link>');
    // No other dropdown gained or lost a link.
    expect(nav).toContain('<Link href="/next-major" data-testid="nav-next-major">Road to LA 2028');
    expect(nav).toContain('<Link href="/fan-zone">Funzone');
    expect(nav).toContain('<Link href="/games/asian-games/aichi-nagoya-2026" data-testid="nav-archives-aichi">Aichi-Nagoya 2026 Asian Games');
  });

  it("footer is untouched: plain News link, no Match Centre link added", () => {
    const site = SITE();
    const footer = site.slice(site.indexOf('<nav aria-label="Footer">'), site.indexOf("</nav>", site.indexOf('<nav aria-label="Footer">')));
    expect(footer).toContain('<Link href="/news">News</Link>');
    expect(footer).not.toContain("/match-centre");
    expect(site).toContain("Legacy · Events · News · Vision2030 · Next Major · Fun");
  });

  it("no new route: App.tsx gains no nav-only route", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/match-centre"');
    expect(app).toContain('path="/news"');
  });
});

describe("v1.4.194 — mobile: News tile expands to Latest news + Match Centre (removed v1.4.197)", () => {
  it("v1.4.197 removes NEWS_SUBS from the drawer; News keeps its mobile entry, Match Centre's panel row removed v1.4.204", () => {
    const mobile = MOBILE();
    expect(mobile).not.toContain("NEWS_SUBS");
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain("top8-news-latest");
    expect(mobile).not.toContain("top8-news-match-centre");
    // The mobile menu still lists News — since v1.4.203 as a
    // tab-bar panel row among the six preview rows. Match Centre
    // sat in the panel's secondary grid until v1.4.204 removed
    // that grid at Aman's ask (the v1.4.194 desktop News submenu
    // is untouched).
    expect(mobile).toContain('testid: "tabmenu-news"');
    expect(mobile).not.toContain('testid: "tabmenu-match-centre"');
  });

  it("v1.4.197 removes the Top 8 grid from the mobile nav", () => {
    const mobile = MOBILE();
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain("Top Destinations");
    expect(mobile).not.toContain("subs: NEWS_SUBS");
    expect(mobile).not.toContain("ExpandableTile");
  });

  it("v1.4.197 removes the tile expand states from the mobile nav", () => {
    const mobile = MOBILE();
    expect(mobile).not.toContain("newsOpen");
    expect(mobile).not.toContain("setNewsOpen(false)");
    expect(mobile).not.toContain('"top8-news"');
    expect(mobile).not.toContain('buttonTestid={isLive ? "top8-live" : isNews ? "top8-news" : "top8-next-major"}');
    expect(mobile).not.toContain("nextMajorOpen");
    expect(mobile).not.toContain("liveOpen");
    expect(mobile).not.toContain('"top8-next-major"');
    expect(mobile).not.toContain('"top8-live"');
  });

  it("v1.4.197 removes the Live tile and quick chips; News keeps its tab, Match Centre panel row removed v1.4.204", () => {
    const mobile = MOBILE();
    // LIVE_SUBS no longer gathers the four live surfaces under a tile.
    expect(mobile).not.toContain("LIVE_SUBS");
    // The pinned quick chips (Match Centre, News, Medals, Schedule)
    // are gone with the top-links block.
    expect(mobile).not.toContain('[["/match-centre", "Match Centre"], ["/news", "News"]');
    // v1.4.203 tab bar: News is a pill tab. Match Centre was a
    // panel secondary row until v1.4.204 removed the "More" grid
    // at Aman's ask. The testids live in the lib (TAB_ITEMS) and
    // are wired in with data-testid={item.testid}.
    expect(read("client/src/lib/tab-bar-203.ts")).not.toContain('testid: "tabmenu-match-centre"');
    expect(read("client/src/lib/tab-bar-203.ts")).toContain('testid: "tab-news"');
    expect(mobile).toContain("data-testid={item.testid}");
    expect(mobile).not.toContain('href: "/match-centre"');
  });
});
