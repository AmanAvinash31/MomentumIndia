/**
 * v1.4.67 — Remove the Glasgow 2026 and Asian Games 2026 pages (Aman:
 * "Remove glasgow and asian games pages also", 20 Nov 2026).
 *
 * Removed, with every link to them:
 * - /games/glasgow-2026 (Commonwealth Games 2026 results hub — rebuilt
 *   as a results hub in v1.4.65, one patch ago) → LEGACY to
 *   /medals/commonwealth.
 * - /games/asian-games-2026 (Asian Games 2026 results hub — retitled
 *   in v1.4.65) → LEGACY to /medals/asian-games.
 *
 * KEPT, deliberately — triple-checked, not in scope:
 * - (REMOVED in v1.4.68, 20 Nov 2026) /games/asian-para-games-2026
 *   was removed at Aman's instruction — see tests/unit/v1-4-68.test.ts.
 *   The 114-medal result still surfaces on /para.
 * - /games/ahmedabad-2030 — the only page left in games.tsx.
 * - The site's medal totals everywhere (1,507 = 41+864+602; /legacy,
 *   /medals pages) — only the two pages' presentation goes.
 * - Server data: the /api/medals/asian-games-2026 endpoint, the
 *   asian-games-2026-medal-table CSV export, the calendar/schedule
 *   provider entries and the events seed rows stay — /medals reads them.
 * - The hub images (hub-asian-games-2026.webp, hub-glasgow-2026.webp)
 *   stay in public/img: the news image logic still uses them.
 * - GAMES_HUBS in content.json was dead data (no consumer anywhere);
 *   (REMOVED in v1.4.68, 20 Nov 2026 — the whole block is gone.)
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, LEGACY, CRAWL_NAV } from "../../client/src/lib/seo";
import { WATCH } from "../../client/src/data/live";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const REMOVED = ["/games/glasgow-2026", "/games/asian-games-2026"];

describe("v1.4.67 — removed pages are gone from routes and SEO", () => {
  it("App.tsx has no route or lazy import for either removed page", () => {
    const app = read("client/src/App.tsx");
    for (const p of REMOVED) {
      expect(app).not.toContain(`path="${p}"`);
    }
    // v1.4.158 reuses the component names on NESTED story-page routes —
    // the names alone no longer prove the short pages are gone; pin the
    // nested routes instead, and the absence of the short paths above.
    expect(app).toContain('path="/games/asian-games/aichi-nagoya-2026"');
    expect(app).toContain('path="/games/commonwealth-games/glasgow-2026"');
    // The pages that stay keep their routes. /medals and its sub-pages
    // are removed too; /legacy is the successor route.
    expect(app).toContain('path="/games/ahmedabad-2030"');
    expect(app).not.toContain('path="/medals/:games"');
    expect(app).not.toContain('path="/medals"');
    expect(app).toContain('path="/legacy"');
  });

  it("games.tsx keeps only Ahmedabad 2030", () => {
    const games = read("client/src/pages/games.tsx");
    expect(games).not.toContain("AsianGames2026");
    expect(games).not.toContain("Glasgow2026");
    expect(games).not.toContain("timeAgo");
    expect(games).not.toContain("AsianMedalRow");
    // The v1.4.65 Glasgow content goes with the page.
    expect(games).not.toContain('data-testid="table-glasgow-sport-medals"');
    expect(games).not.toContain("India finished 4th at the Glasgow 2026 Commonwealth Games");
    expect(games).not.toContain("targets podium finishes");
    expect(games).toContain("export function Ahmedabad2030()");
    expect(games).toContain("Ahmedabad hosts the 2030 Commonwealth Games");
  });

  it("seoFor returns 404 for the removed pages", () => {
    for (const p of REMOVED) {
      expect(seoFor(p).status).toBe(404);
    }
  });

  it("the sitemap drops both removed pages (the Para Games page went in v1.4.68)", () => {
    const paths = sitemapEntries().map(e => e.path);
    for (const p of REMOVED) {
      expect(paths).not.toContain(p);
    }
    expect(paths).not.toContain("/games/asian-para-games-2026");
    expect(paths).toContain("/games/ahmedabad-2030");
    // /medals and its sub-pages are removed from the sitemap too;
    // /legacy stays indexed as their successor.
    expect(paths).not.toContain("/medals");
    expect(paths).not.toContain("/medals/asian-games");
    expect(paths).not.toContain("/medals/commonwealth");
    expect(paths).toContain("/legacy");
  });

  it("LEGACY redirects the removed pages and their old short URLs to live medals pages", () => {
    const map = new Map(LEGACY);
    expect(map.get("/games/asian-games-2026")).toBe("/medals/asian-games");
    expect(map.get("/games/glasgow-2026")).toBe("/medals/commonwealth");
    expect(map.get("/asian-games-2026")).toBe("/medals/asian-games");
    expect(map.get("/glasgow-2026")).toBe("/medals/commonwealth");
    expect(map.get("/medals-table")).toBe("/medals"); // v1.4.102: was /medals/asian-games.
    // The Para Games short URLs were repointed to /para in v1.4.68.
    // v1.4.102: /live now goes to the live-results page instead.
    expect(map.get("/live")).toBe("/match-centre");
    expect(map.get("/asian-para-games")).toBe("/para");
    // No LEGACY target is itself a removed page.
    for (const [, to] of LEGACY) {
      expect([...REMOVED, "/games/asian-para-games-2026", "/road-to-la-2028"]).not.toContain(to);
    }
  });

  it("CRAWL_NAV drops both removed pages (the Para Games page went in v1.4.68)", () => {
    const hrefs = CRAWL_NAV.map(([, h]) => h);
    for (const p of REMOVED) {
      expect(hrefs).not.toContain(p);
    }
    expect(hrefs).not.toContain("/games/asian-para-games-2026");
    expect(hrefs).toContain("/games/ahmedabad-2030");
  });
});

describe("v1.4.67 — every link to the removed pages is gone", () => {
  it("mobile nav lists neither removed page", () => {
    const nav = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    for (const p of REMOVED) {
      expect(nav).not.toContain(`href: "${p}"`);
    }
    expect(nav).not.toContain('href: "/games/asian-para-games-2026"');
  });

  it("v1.4.72: the dead SearchPalette is gone, so it offers neither removed page nor any page", () => {
    const site = read("client/src/components/site.tsx");
    for (const p of REMOVED) {
      expect(site).not.toContain(`"${p}"`);
    }
    expect(site).not.toContain('"/games/asian-para-games-2026"');
    expect(site).not.toContain("export function SearchPalette(");
  });

  it("the medals page is gone, so it no longer links to the Asian Games hub", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    // The successor /legacy carries no link to the removed hub either,
    // and the 2026 result itself stays there.
    const legacy = read("client/src/pages/legacy-hub.tsx") + read("client/src/pages/legacy-hub-runtime.ts");
    expect(legacy).not.toContain("/games/asian-games-2026");
    expect(legacy).not.toContain("Open the 2026 hub");
    expect(legacy).toContain("Aichi-Nagoya 2026");
  });

  it("the watch list repoints the Asian Games replays row; the Para row went to /para in v1.4.68", () => {
    const live = read("client/src/data/live.ts");
    expect(live).not.toContain('href: "/games/asian-games-2026"');
    expect(live).not.toContain('href: "/games/glasgow-2026"');
    const replays = WATCH.find(w => w.comp === "Asian Games 2026 (replays)");
    expect(replays?.href).toBe("/legacy"); // /medals/asian-games removed; replays row repoints to /legacy.
    const apg = WATCH.find(w => w.comp === "Asian Para Games 2026");
    expect(apg?.href).toBe("/para");
  });

  it("the dead GAMES_HUBS block is gone entirely (v1.4.68)", () => {
    const content = JSON.parse(read("client/src/data/content.json"));
    expect(content).not.toHaveProperty("GAMES_HUBS");
  });

  it("no client source links to either removed page", () => {
    // Cheap whole-tree sweep: every .tsx/.ts under client/ except
    // seo.ts (the two paths appear there only as LEGACY redirect
    // sources — pinned separately below) and the two image keys in
    // data/index.ts (filenames, not page links).
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const p = path.join(dir, d.name);
        return d.isDirectory() ? walk(p) : [p];
      });
    const files = walk(path.resolve(ROOT, "client/src"))
      .filter(f => /\.(tsx?|json)$/.test(f))
      .filter(f => !f.endsWith("client/src/lib/seo.ts"));
    for (const f of files) {
      const s = fs.readFileSync(f, "utf8");
      expect(s, f).not.toContain("/games/asian-games-2026");
      expect(s, f).not.toContain("/games/glasgow-2026");
    }
  });

  it("in seo.ts the two paths appear only as LEGACY redirect sources", () => {
    const seo = read("client/src/lib/seo.ts");
    for (const p of REMOVED) {
      const lines = seo.split("\n").filter(l => l.includes(p));
      expect(lines.length).toBe(1);
      // The single occurrence is the LEGACY redirect pair itself.
      expect(lines[0]).toContain(`["${p}", "/medals/`);
    }
  });
});

describe("v1.4.67 — what stays is untouched", () => {
  it("the Asian Para Games page is gone (removed in v1.4.68)", () => {
    expect(seoFor("/games/asian-para-games-2026").status).toBe(404);
    const live = read("client/src/pages/live.tsx");
    expect(live).not.toContain("ParaGames2026");
  });

  it("the medal totals are unchanged everywhere", () => {
    const seo = read("client/src/lib/seo.ts");
    expect(seo).toContain("1,507");
    expect(seoFor("/legacy").title).toContain("1,507");
    // The /medals sub-pages are gone (seoFor 404s them; LEGACY 301s to
    // /legacy) — the split stays pinned where it now lives.
    expect(seoFor("/medals/commonwealth").status).toBe(404);
    expect(seoFor("/medals/asian-games").status).toBe(404);
    expect(read("client/src/pages/plus.tsx")).toContain("(Olympics 41, Asian Games 864, Commonwealth Games 602)");
    // The 864-vs-863 and 602-vs-603 warnings are still open — nothing
    // here changes a total either way.
    expect(read("client/src/pages/legacy-hub-runtime.ts")).toContain("Aichi-Nagoya 2026");
  });

  it("server data for the two Games stays for /medals", () => {
    // v1.4.185 B3: the medal-table route moved from routes.ts into routes-misc.ts.
    const routes = read("server/routes-misc.ts");
    expect(routes).toContain("asian-games-2026-medal-table");
    const calendar = read("server/providers/calendar.ts");
    expect(calendar).toContain('id: "asian-games-2026"');
    expect(calendar).toContain('id: "glasgow-2026"');
  });
});
