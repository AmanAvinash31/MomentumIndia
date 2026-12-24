/**
 * v1.4.68 — Remove the Asian Para Games page and the GAMES_HUBS dead
 * data block (Aman: "Remove asian parsgames and this dead data block",
 * 20 Nov 2026).
 *
 * Removed:
 * - /games/asian-para-games-2026 → LEGACY to /para (the Para sport
 *   hub — the nearest live page; there is NO para medals page, the
 *   /medals/:games slugs are olympics / commonwealth / asian-games).
 *   Old short URLs /live and /asian-para-games repoint to /para too.
 * - The whole GAMES_HUBS block from client/src/data/content.json
 *   (3 entries, dead data — no consumer anywhere, verified again
 *   in the v1.4.67 base before removal).
 *
 * KEPT, deliberately — triple-checked, not in scope:
 * - /para itself: the 114-medal Aichi-Nagoya 2026 result still
 *   surfaces there (ParaHub stat "Medals at the Asian Para Games,
 *   30 gold", apgTotal fallback 114 via /api/paralympics) and in
 *   the /polls archive row ("India 114 medals — 30 gold, 35 silver,
 *   49 bronze — 4th place, a record haul.").
 * - The hub images (hub-asian-para-games-2026.webp etc.): the news
 *   image logic still uses them; the Desk preview article
 *   "asian-para-games-2026-preview" stays.
 * - Server data: /api/paralympics (feeds /para), the
 *   /api/medals/asian-para-games-2026 provider entry + endpoint
 *   (generic medals endpoint, still registered), the calendar /
 *   schedule provider entries and the events seed row stay — the
 *   Asian Para Games 2026 is still an event in the directory.
 * - The site's medal totals everywhere (1,507 = 41+864+602).
 * - The seo.ts body line saying Hangzhou 111 went WITH the page's
 *   PAGES entry (it appeared only there) — the revised-108 question
 *   goes with it; nothing else in the code says 111 for Hangzhou.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seoFor, sitemapEntries, LEGACY, CRAWL_NAV } from "../../client/src/lib/seo";
import { WATCH, NEXT_EVENTS } from "../../client/src/data/live";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

const PAGE = "/games/asian-para-games-2026";

describe("v1.4.68 — the Asian Para Games page is gone", () => {
  it("App.tsx has no route or lazy import for the page", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain(`path="${PAGE}"`);
    expect(app).not.toContain("ParaGames2026");
    // The pages that stay keep their routes.
    expect(app).toContain('path="/para"');
    expect(app).toContain('path="/games/ahmedabad-2030"');
    expect(app).toContain('path="/watch"');
  });

  it("live.tsx has no ParaGames2026 component or its medal-table interface", () => {
    const live = read("client/src/pages/live.tsx");
    expect(live).not.toContain("ParaGames2026");
    expect(live).not.toContain("APGMedalTableResponse");
    expect(live).not.toContain("5th Asian Para Games · Aichi-Nagoya, Japan · Final Results");
    expect(live).not.toContain("Ended · 24 Oct 2026");
    // The shared watch helpers that lived beside it stay for /watch.
    expect(live).toContain("function WatchCard");
    expect(live).toContain("function DynamicWatchCard");
    expect(live).toContain("interface DynamicBroadcastItem");
    // WhereToWatch and the other live pages stay.
    expect(live).toContain("export function WhereToWatch()");
    expect(live).toContain("export function Leagues()");
    expect(live).not.toContain("export function LiveStrip()");
  });

  it("seoFor returns 404 for the page", () => {
    expect(seoFor(PAGE).status).toBe(404);
  });

  it("the sitemap drops the page and keeps /para and Ahmedabad 2030", () => {
    const paths = sitemapEntries().map(e => e.path);
    expect(paths).not.toContain(PAGE);
    expect(paths).toContain("/para");
    expect(paths).toContain("/games/ahmedabad-2030");
  });

  it("LEGACY redirects the page and its old short URLs to /para", () => {
    const map = new Map(LEGACY);
    expect(map.get(PAGE)).toBe("/para");
    expect(map.get("/live")).toBe("/match-centre"); // v1.4.102: was /para.
    expect(map.get("/asian-para-games")).toBe("/para");
    // No LEGACY target is itself a removed page.
    for (const [, to] of LEGACY) {
      expect(["/games/glasgow-2026", "/games/asian-games-2026", PAGE, "/road-to-la-2028"]).not.toContain(to);
    }
  });

  it("CRAWL_NAV drops the page", () => {
    const hrefs = CRAWL_NAV.map(([, h]) => h);
    expect(hrefs).not.toContain(PAGE);
    expect(hrefs).toContain("/para");
  });
});

describe("v1.4.68 — every link to the page is gone or repointed", () => {
  it("mobile nav no longer lists the page", () => {
    const nav = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(nav).not.toContain(`href: "${PAGE}"`);
    // v1.4.197: the /para control was the Grassroots accordion link,
    // removed with the Directories & Guides block; the drawer menu's
    // /legacy link is the control now. /para itself is untouched
    // (still a route, still the repoint target).
    expect(nav).toContain('href: "/legacy"');
  });

  it("v1.4.72: the dead SearchPalette is gone, so its answers list goes with it (UnifiedSearch is the live search)", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).not.toContain("export function SearchPalette(");
    expect(site).not.toContain(`"${PAGE}"`);
    expect(site).not.toContain('["When are the Asian Para Games?", "18 to 24 October 2026 in Aichi-Nagoya", "/para"]');
    expect(site).not.toContain('["Para sport hub and Asian Para Games", "/para"]');
  });

  it("v1.4.72: command-center.tsx is deleted outright (FrontPageCommandCenter had no importers)", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/components/command-center.tsx"))).toBe(false);
  });

  it("unified search carries no /para quick link (v1.4.204: Popular Destinations removed)", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).not.toContain(PAGE);
    expect(us).not.toContain("Live Hub");
    // The quick link repointed to /para in v1.4.68 lived in the
    // Popular Destinations card; Aman removed that card whole in
    // v1.4.204, so the link and its wording are gone with it.
    expect(us).not.toContain('handleSelect("/para")');
    expect(us).not.toContain("Asian Para Games 2026 · Final results");
    expect(us).not.toContain("Popular Destinations");
  });

  it("the watch list row and the athlete NextUp countdown repoint to /para", () => {
    const apg = WATCH.find(w => w.comp === "Asian Para Games 2026");
    expect(apg?.href).toBe("/para");
    expect(NEXT_EVENTS.apg.href).toBe("/para");
    const live = read("client/src/data/live.ts");
    expect(live).not.toContain(`href: "${PAGE}"`);
  });

  it("v1.4.72: LiveStrip is gone, so the home strip card is gone with it", () => {
    const live = read("client/src/pages/live.tsx");
    expect(live).not.toContain("export function LiveStrip()");
    expect(live).not.toContain("live-strip-");
  });

  it("no client source links to the page", () => {
    // Whole-tree sweep: every .tsx/.ts/.json under client/src except
    // seo.ts (the path appears there only as a LEGACY redirect source
    // — pinned separately below).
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
      expect(s, f).not.toContain(PAGE);
    }
  });

  it("in seo.ts the path appears exactly once, as a LEGACY source to /para", () => {
    const seo = read("client/src/lib/seo.ts");
    const lines = seo.split("\n").filter(l => l.includes(PAGE));
    expect(lines.length).toBe(1); // the LEGACY array is one long line
    const hits = lines[0].split(PAGE).length - 1;
    expect(hits).toBe(1); // only the new entry names the page; /live and
    // /asian-para-games no longer point at it (/live went to
    // /match-centre in v1.4.102; /asian-para-games still goes to /para)
    expect(lines[0]).toContain(`["${PAGE}", "/para"]`);
    expect(lines[0]).toContain('["/live", "/match-centre"]');
    expect(lines[0]).toContain('["/asian-para-games", "/para"]');
  });
});

describe("v1.4.68 — GAMES_HUBS is gone and what stays is untouched", () => {
  it("content.json has no GAMES_HUBS key", () => {
    const content = JSON.parse(read("client/src/data/content.json"));
    expect(content).not.toHaveProperty("GAMES_HUBS");
    // The neighbouring keys survive the cut.
    expect(content).toHaveProperty("HISTORY");
    expect(content).toHaveProperty("BLOGS");
    expect(content).toHaveProperty("ARTICLES");
  });

  it("no source anywhere references GAMES_HUBS", () => {
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const p = path.join(dir, d.name);
        return d.isDirectory() ? walk(p) : [p];
      });
    for (const dir of ["client/src", "server", "shared"]) {
      for (const f of walk(path.resolve(ROOT, dir)).filter(f => /\.(tsx?|json)$/.test(f))) {
        expect(fs.readFileSync(f, "utf8"), f).not.toContain("GAMES_HUBS");
      }
    }
  });

  it("the 114-medal Para result still surfaces on /para", () => {
    const plus = read("client/src/pages/plus.tsx");
    expect(plus).toContain("export function ParaHub()");
    expect(plus).toContain("const apgTotal = paraData?.active?.total ?? 114;");
    expect(plus).toContain("const apgGold = paraData?.active?.gold ?? 30;");
    expect(plus).toContain('"/api/paralympics"');
  });

  it("the medal totals are unchanged everywhere", () => {
    const seo = read("client/src/lib/seo.ts");
    expect(seo).toContain("1,507");
    expect(seoFor("/legacy").title).toContain("1,507");
    // /medals/asian-games is removed (seoFor 404s it; LEGACY 301s to
    // /legacy) — the split stays pinned where it now lives.
    expect(seoFor("/medals/asian-games").status).toBe(404);
    expect(read("client/src/pages/plus.tsx")).toContain("(Olympics 41, Asian Games 864, Commonwealth Games 602)");
  });

  it("server data for the Para Games stays", () => {
    const provider = read("server/providers/wikipedia-medals.ts");
    expect(provider).toContain('gamesId: "asian-para-games-2026"');
    const calendar = read("server/providers/calendar.ts");
    expect(calendar).toContain('id: "asian-para-games-2026"');
    const seed = read("server/events-seed.ts");
    expect(seed).toContain('event_id: "asian-para-games-2026"');
  });
});
