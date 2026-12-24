/**
 * v1.4.66 — Remove the unnecessary pages/links (Aman: "remove them all",
 * 20 Nov 2026).
 *
 * Removed, with every link to them:
 * - /my-momentum (follow/alerts page; the 403 bug dies with it) — the
 *   /api/follow and /api/subscribe endpoints STAY: the follow buttons on
 *   athlete/event pages still POST to /api/follow.
 * - /clubs (empty directory) — GET + POST /api/clubs go too (the Clubs
 *   page was their only caller); the clubs table and addClub in
 *   storage.ts STAY (admin submissions).
 * - /golden-moments (slideshow page) — the homepage's own GoldenMoments
 *   slideshow section STAYS; only its "All golden moments →" link goes.
 * - /games/events (duplicate of /events, in the sitemap as its own URL)
 *   — now a LEGACY redirect to /events.
 * - /sources route (duplicate of /about/sources) — the LEGACY redirect
 *   to /about/sources now does the work (it was only in ALIASES before,
 *   so the redirect did not exist until this patch).
 * - Footer bottom-bar "Primary data sources" link — the footer nav's
 *   "Data Sources" link was the only link to /about/sources then
 *   (v1.4.82 adds a second: the photo-credits note's "Full photo
 *   credits" link).
 * - /medal-story links (the page does not exist) — repointed to /medals.
 *
 * LEGACY repoints: /following → /fan-zone, /coaches → /facilities,
 * /gallery → /fan-zone.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, LEGACY, CRAWL_NAV } from "../../client/src/lib/seo";
import { ARCHIVE_ROWS } from "../../client/src/data/polls";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const REMOVED = ["/my-momentum", "/clubs", "/golden-moments", "/games/events"];

describe("v1.4.66 — removed pages are gone from routes and SEO", () => {
  it("App.tsx has no route or lazy import for any removed page", () => {
    const app = read("client/src/App.tsx");
    for (const p of [...REMOVED, "/sources"]) {
      expect(app).not.toContain(`path="${p}"`);
    }
    expect(app).not.toContain("MyMomentum");
    expect(app).not.toContain("GoldenMoments");
    expect(app).not.toContain('const Clubs = lazy');
    // The pages that stay keep their routes.
    expect(app).toContain('path="/about/sources"');
    expect(app).toContain('path="/events"');
    expect(app).toContain('path="/para"');
    expect(app).toContain('path="/adopt-a-ground"');
  });

  it("seoFor returns 404 for the removed pages", () => {
    for (const p of REMOVED) {
      expect(seoFor(p).status).toBe(404);
    }
  });

  it("the sitemap drops all four removed pages and keeps /about/sources", () => {
    const paths = sitemapEntries().map(e => e.path);
    for (const p of REMOVED) {
      expect(paths).not.toContain(p);
    }
    expect(paths).toContain("/about/sources");
    expect(paths).toContain("/events");
  });

  it("LEGACY redirects the removed short URLs to live pages", () => {
    const map = new Map(LEGACY);
    expect(map.get("/games/events")).toBe("/events");
    expect(map.get("/sources")).toBe("/about/sources");
    expect(map.get("/following")).toBe("/fan-zone");
    expect(map.get("/coaches")).toBe("/facilities");
    expect(map.get("/gallery")).toBe("/fan-zone");
    // No LEGACY target is itself a removed page.
    for (const [, to] of LEGACY) {
      expect(REMOVED).not.toContain(to);
    }
  });

  it("CRAWL_NAV has no /clubs entry", () => {
    expect(CRAWL_NAV.map(([, p]) => p)).not.toContain("/clubs");
    expect(CRAWL_NAV.map(([, p]) => p)).toContain("/about/sources");
  });
});

describe("v1.4.66 — removed page components are gone, neighbours stay", () => {
  it("plus.tsx has no MyMomentum and no /my-momentum card; ParaHub and WomenInSport stay; v1.4.72 removes PlusBand", () => {
    const src = read("client/src/pages/plus.tsx");
    expect(src).not.toContain("MyMomentum");
    expect(src).not.toContain("/my-momentum");
    expect(src).toContain("export function ParaHub()");
    expect(src).toContain("export function WomenInSport()");
    expect(src).not.toContain("export function PlusBand()");
  });

  it("community.tsx has no Clubs component; AdoptGround stays; no /api/clubs call", () => {
    const src = read("client/src/pages/community.tsx");
    expect(src).not.toContain("export function Clubs()");
    expect(src).not.toContain("/api/clubs");
    expect(src).toContain("export function AdoptGround()");
  });

  it("rise.tsx has no GoldenMoments page; Stories stays and v1.4.72 removes RiseBand; MOMENTS still feeds the homepage", () => {
    const src = read("client/src/pages/rise.tsx");
    expect(src).not.toContain("GoldenMoments");
    expect(src).not.toContain("/golden-moments");
    expect(src).toContain("export function Stories()");
    expect(src).not.toContain("export function RiseBand()");
    const data = read("client/src/data/rise.ts");
    expect(data).toContain("export const MOMENTS");
  });
});

describe("v1.4.66 — every link to a removed page is gone", () => {
  it("mobile nav no longer lists My Momentum, Clubs and Coaches or Golden Moments", () => {
    const nav = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(nav).not.toContain("/my-momentum");
    expect(nav).not.toContain("/clubs");
    expect(nav).not.toContain("/golden-moments");
    expect(nav).not.toContain("My Momentum");
    expect(nav).not.toContain("Clubs and Coaches");
    expect(nav).not.toContain("Golden Moments");
  });

  it("command palette no longer offers the removed pages", () => {
    const tsx = read("client/src/components/site.tsx");
    expect(tsx).not.toContain('"/my-momentum"');
    expect(tsx).not.toContain('"/clubs"');
    expect(tsx).not.toContain('"/golden-moments"');
    expect(tsx).not.toContain("My Momentum: follow athletes and sports");
    expect(tsx).not.toContain("Clubs and coaches near me");
    expect(tsx).not.toContain("Golden moments slideshow");
  });

  it("footer links to /about/sources twice (nav + photo credits) and has no 'Primary data sources' link", () => {
    const tsx = read("client/src/components/site.tsx");
    // v1.4.82: nav "Data Sources" + the athlete-photo attribution note's
    // "Full photo credits" link.
    expect((tsx.match(/href="\/about\/sources"/g) ?? []).length).toBe(2);
    expect(tsx).toContain('href="/about/sources">Data Sources</Link>');
    expect(tsx).toContain('href="/about/sources" className="underline hover:text-white">Full photo credits</Link>');
    expect(tsx).not.toContain("Primary data sources");
  });

  it("live.tsx has no 'Find a club or coach' button; 'Facilities by state' stays", () => {
    const src = read("client/src/pages/live.tsx");
    expect(src).not.toContain("/clubs");
    expect(src).not.toContain("Find a club or coach");
    expect(src).toContain("Facilities by state");
  });

  it("homepage slideshow stays but has no 'All golden moments' link", () => {
    const src = read("client/src/pages/home.tsx");
    expect(src).toContain("function GoldenMoments()");
    expect(src).toContain("GOLDEN = MOMENTS.filter");
    expect(src).not.toContain("/golden-moments");
    expect(src).not.toContain("All golden moments");
  });

  it("privacy page has no My Momentum link; the contact-form link stays", () => {
    const src = read("client/src/pages/legal.tsx");
    expect(src).not.toContain('href="/my-momentum"');
    expect(src).toContain('href="/contact"');
  });

  it("/medal-story links now go to /legacy (polls archive + /polls SEO links)", () => {
    expect(ARCHIVE_ROWS[0].href).toBe("/legacy");
    expect(ARCHIVE_ROWS[1].href).toBe("/legacy");
    const polls = read("client/src/data/polls.ts");
    expect(polls).not.toContain("/medal-story");
    const seo = read("client/src/lib/seo.ts");
    // v1.4.69: "/medal-story" re-enters seo.ts exactly once, as a LEGACY
    // redirect source — first to /medals, now to /legacy since /medals
    // itself is removed; the page itself stays removed.
    expect(seo.split('"/medal-story"').length - 1).toBe(1);
    expect(seo).toContain('["/medal-story", "/legacy"]');
    expect(seoFor("/polls").links).toContainEqual(["India's medal legacy", "/legacy"]);
  });
});

describe("v1.4.66 — what stays: follow API, clubs storage, manage-token comment", () => {
  it("the follow API stays: action-buttons still POSTs /api/follow", () => {
    const src = read("client/src/components/action-buttons.tsx");
    expect(src).toContain('"/api/follow"');
  });

  it("server still has the /api/follow and /api/subscribe endpoints", () => {
    // v1.4.185 B3: the public endpoints moved from routes.ts into routes-public.ts.
    const routes = read("server/routes-public.ts");
    expect(routes).toContain('app.post("/api/follow"');
    expect(routes).toContain('app.post("/api/subscribe"');
    // The stale manage-URL comment no longer points at the removed page.
    expect(routes).not.toContain("/my-momentum?email=");
  });

  it("server has no /api/clubs endpoints, but the clubs table and addClub stay in storage", () => {
    const live = read("server/routes-live.ts");
    expect(live).not.toContain("/api/clubs");
    const storage = read("server/storage.ts");
    expect(storage).toContain("CREATE TABLE IF NOT EXISTS clubs");
    expect(storage).toContain("addClub:");
    expect(storage).toContain("clubs: () =>");
  });
});
