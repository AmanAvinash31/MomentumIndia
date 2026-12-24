/**
 * v1.4.72 — the cleanup patch (Aman approved removing everything the
 * audit found, except the Ahmedabad 2030 page, which stays).
 *
 * (A) 25 dead code items deleted (components, exports, consts, helpers).
 * (B) 22 dead API route items / 29 routes deleted.
 * (C) /hall-of-fame page deleted; LEGACY /hall-of-fame and /hall both
 *     redirect to /athletes; its /api/hall-of-fame endpoint deleted too
 *     (the page was its only caller).
 * (D) /games/ahmedabad-2030 STAYS and gains a footer link.
 *
 * Universe totals verified by a temporary probe test (deleted after):
 * sitemap 268 -> 267 (one P key dropped), LEGACY 52 -> 53 (one entry
 * added; /hall repointed in place), CRAWL_NAV 24 unchanged.
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { seoFor, sitemapEntries, LEGACY, CRAWL_NAV } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");

// ---------- (C) hall-of-fame ----------

describe("v1.4.72 — /hall-of-fame is gone and redirects to /athletes", () => {
  it("LEGACY maps /hall-of-fame and /hall to /athletes", () => {
    const map = new Map(LEGACY);
    expect(map.get("/hall-of-fame")).toBe("/athletes");
    expect(map.get("/hall")).toBe("/athletes");
    expect(LEGACY).toHaveLength(61); // /medals removal: +6 (/medals + its five sub-pages → /legacy). v1.4.102: +1 for the /road-to-la-2028 → /next-major redirect. v1.4.124: +1 for /athletes/ankush-panghal → /athletes/ankush.
  });

  it("each target is a live route in App.tsx", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/athletes"');
  });

  it("no page or route is re-added for /hall-of-fame", () => {
    const app = read("client/src/App.tsx");
    expect(app).not.toContain('path="/hall-of-fame"');
    expect(app).not.toContain("HallOfFame");
    expect(read("client/src/pages/explore.tsx")).not.toContain("export function HallOfFame()");
    expect(read("client/src/pages/explore.tsx")).not.toContain("/api/hall-of-fame");
  });

  it("seoFor 404s the page and the sitemap drops it (371 entries)", () => {
    expect(seoFor("/hall-of-fame").status).toBe(404);
    const paths = sitemapEntries().map((e) => e.path);
    expect(paths).not.toContain("/hall-of-fame");
    expect(sitemapEntries()).toHaveLength(400) // v4.0.11: +29 baked; // /medals removal: −4 medals sitemap entries → 371. v1.4.190: +43 Desk article URLs (6–8 Dec) → 354. // v1.4.196: +20 Desk article URLs (9 Dec) → 374. // v1.4.202: +1 Desk article URL (11 Dec) → 375. v1.4.188: +2 for /about/privacy and /about/terms (G) → 311. v1.4.185: +2 for /athletes/compare (§3.1) and /about/corrections (B10) → 309. v1.4.169: +16 for the new Desk article URLs (ids 159–174) → 307. // v1.4.108: +1 for the new Priyansh Arya article URL → 283. v1.4.77: the 267 pin was already stale on the v1.4.76 base (270, verified by a baseline vitest run); v1.4.77 adds the 4 new article URLs → 274. v1.4.78: +1 for the new /guide page (added to the seo P map; articles and people counts unchanged). v1.4.79: menu reorder, no sitemap change. v1.4.80: menu reorder, no sitemap change. v1.4.81: +1 for the new Hockey Centenary Series article URL → 276. v1.4.83: +1 for the new Test day-4 Wellington article URL → 277. v1.4.87: +1 for the new Jamshed Alam SMAT article URL → 278.; v1.4.94: +3 Desk stories (Women's ACT Thailand 7-0, National squash champions, India A lose to Pakistan Shaheens) → 281. v1.4.102: −2 for the removed /road-to-la-2028 and /about/credits page entries → 279. v1.4.103: +2 Desk stories (Wellington Test draw, Syed Modi preview) → 281. v1.4.107: +1 for the new ITTF U19 boys bronze article URL → 282. v1.4.109: +3 preview articles (2nd Test, World Tour Finals, KIYG) → 286. v1.4.110: +1 for the new India U19 Women vs England preview article URL → 287. v1.4.114: +1 for the new Vaibhav Sooryavanshi 204 article URL → 288. v1.4.120: +1 for the new P. T. Usha IOA article URL → 289. v1.4.158: +2 for the Games 2026 story pages (/games/asian-games/aichi-nagoya-2026, /games/commonwealth-games/glasgow-2026) → 291.
    expect(paths).toContain("/athletes");
  });

  it("no LEGACY target is itself a removed page", () => {
    const removed = ["/hall-of-fame", "/my-momentum", "/clubs", "/golden-moments", "/medal-story", "/games/events", "/sources"];
    for (const [, to] of LEGACY) {
      expect(removed).not.toContain(to);
    }
  });
});

// ---------- (A) dead code ----------

describe("v1.4.72 — dead components and exports are gone, neighbours stay", () => {
  it("site.tsx: SearchPalette, LangSwitch and Ticker are gone; Header, Footer and ThemeToggle stay", () => {
    const src = read("client/src/components/site.tsx");
    expect(src).not.toContain("export function SearchPalette(");
    expect(src).not.toContain("export function LangSwitch(");
    expect(src).not.toContain("export function Ticker()");
    expect(src).toContain("export function Header(");
    expect(src).toContain("export function Footer()");
    expect(src).toContain("export function ThemeToggle(");
  });

  it("command-center.tsx and homepage-fixtures.ts are deleted outright", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/components/command-center.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, "client/src/lib/homepage-fixtures.ts"))).toBe(false);
  });

  it("live.tsx: LiveStrip is gone; WhereToWatch and Leagues stay", () => {
    const src = read("client/src/pages/live.tsx");
    expect(src).not.toContain("export function LiveStrip()");
    expect(src).toContain("export function WhereToWatch()");
    expect(src).toContain("export function Leagues()");
  });

  it("charts.tsx is deleted outright (DailyChart and the other charts with it)", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/components/charts.tsx"))).toBe(false);
  });

  it("nation.tsx, plus.tsx, rise.tsx: the home bands are gone; the pages stay", () => {
    expect(read("client/src/pages/nation.tsx")).not.toContain("export function NationBand()");
    expect(read("client/src/pages/plus.tsx")).not.toContain("export function PlusBand()");
    expect(read("client/src/pages/rise.tsx")).not.toContain("export function RiseBand()");
    expect(read("client/src/pages/plus.tsx")).toContain("export function ParaHub()");
    expect(read("client/src/pages/rise.tsx")).toContain("export function Stories()");
  });

  it("home.tsx: localized is gone", () => {
    expect(read("client/src/pages/home.tsx")).not.toContain("export const localized");
    expect(read("client/src/pages/home.tsx")).toContain("export function StoryCard(");
  });

  it("live.ts: the stale consts are gone; the live tables stay", () => {
    const src = read("client/src/data/live.ts");
    expect(src).not.toContain("APG_VENUES");
    expect(src).not.toContain("KIYG25_VERIFIED");
    expect(src).not.toContain("NG25_VERIFIED");
    expect(src).not.toContain("LIVE_DATA_VERIFIED");
    expect(src).toContain("export const KIYG25");
    expect(src).toContain("export const NG25");
  });

  it("events-types.ts: the unused consts are gone; CATEGORY_COLORS stays", () => {
    const src = read("client/src/components/events/events-types.ts");
    expect(src).not.toContain("ALL_36_STATES_AND_UTS");
    expect(src).not.toContain("SPORT_CATEGORIES");
    expect(src).toContain("export const CATEGORY_COLORS");
  });

  it("seo.ts: BASE_URL, ogUrl and updateSeo are gone; the live ones stay", () => {
    const src = read("client/src/lib/seo.ts");
    expect(src).not.toContain("export const BASE_URL");
    expect(src).not.toContain("export function ogUrl(");
    expect(src).not.toContain("export const updateSeo");
    expect(src).toContain("export const CANONICAL_ORIGIN");
    expect(src).toContain("export function canonicalUrl(");
    expect(src).toContain("export function updateClientSeo(");
  });

  it("data/index.ts: BACKFILL_STATS, CWG_EDITION_HOSTS and GamesKey are gone; PEOPLE and the backfill helpers stay", () => {
    const src = read("client/src/data/index.ts");
    expect(src).not.toContain("BACKFILL_STATS");
    expect(src).not.toContain("CWG_EDITION_HOSTS");
    expect(src).not.toContain("GamesKey");
    expect(src).toContain("export const PEOPLE");
    expect(src).toContain("export const mergeBackfillRows");
    expect(src).toContain("export const parseBackfillRow");
  });

  it("image-fit.ts: coverVisibleFraction is gone; the aspect-class helpers stay", () => {
    const src = read("client/src/lib/image-fit.ts");
    expect(src).not.toContain("coverVisibleFraction");
    expect(src).toContain("export function newsCardAspectClass");
    expect(src).toContain("export function storyCardAspectClass");
  });

  it("polls.ts: splitEventPolls is gone; isEventPollClosed stays", () => {
    const src = read("client/src/data/polls.ts");
    expect(src).not.toContain("splitEventPolls");
    expect(src).toContain("export function isEventPollClosed");
  });

  it("UnifiedSearch is untouched — it is the live search", () => {
    expect(fs.existsSync(path.join(ROOT, "client/src/components/unified-search.tsx"))).toBe(true);
    expect(read("client/src/App.tsx")).toContain("UnifiedSearch");
  });
});

// ---------- (B) dead API routes (source-level) ----------

describe("v1.4.72 — dead API routes are gone from the server source", () => {
  it("routes-events.ts: the superseded list routes and the sync POST are gone; directory, counts, detail, export and sync/status stay", () => {
    const src = read("server/routes-events.ts");
    for (const r of [
      '"/api/events/summary"',
      '"/api/events/map"',
      '"/api/events/calendar"',
      '"/api/events/states"',
      '"/api/events/analytics"',
    ]) {
      expect(src).not.toContain(r);
    }
    expect(src).not.toContain('app.get("/api/events",');
    expect(src).not.toContain('app.post("/api/events/sync",');
    expect(src).not.toContain("eventsSyncEngine");
    expect(src).toContain('app.get("/api/events/directory"');
    expect(src).toContain('app.get("/api/events/counts"');
    expect(src).toContain('app.get("/api/events/:id"');
    expect(src).toContain('app.get("/api/events/export/csv"');
    expect(src).toContain('app.get("/api/events/sync/status"');
  });

  it("routes-dynamic.ts: games/active, schedule, watch/channels and hall-of-fame are gone; paralympics, athletes, watch/schedule and medals stay", () => {
    const src = read("server/routes-dynamic.ts");
    expect(src).not.toContain('"/api/games/active"');
    expect(src).not.toContain('"/api/schedule"');
    expect(src).not.toContain('"/api/watch/channels"');
    expect(src).not.toContain('"/api/hall-of-fame"');
    expect(src).not.toContain("hallOfFameStorage");
    expect(src).toContain('app.get("/api/paralympics"');
    expect(src).toContain('app.get("/api/athletes"');
    expect(src).toContain('app.get("/api/watch/schedule"');
    expect(src).toContain('app.get("/api/medals/overview"');
  });

  it("routes-providers.ts: calendar, hero/games, medals/:gamesId and the two provider feeds are gone; coming-up, standings and status stay", () => {
    const src = read("server/routes-providers.ts");
    expect(src).not.toContain('app.get("/api/calendar",');
    expect(src).not.toContain('"/api/hero/games"');
    expect(src).not.toContain('"/api/medals/:gamesId"');
    expect(src).not.toContain('"/api/providers/gdelt-headlines"');
    expect(src).not.toContain('"/api/providers/official-links"');
    expect(src).not.toContain("gdeltProvider");
    expect(src).not.toContain("officialLinksProvider");
    expect(src).toContain('app.get("/api/calendar/coming-up"');
    expect(src).toContain('app.get("/api/standings/football"');
    expect(src).toContain('app.get("/api/providers/status"');
  });

  it("routes-agent.ts: agent/status and the scorecard stubs are gone; health, news, results and query stay", () => {
    const src = read("server/routes-agent.ts");
    expect(src).not.toContain('"/api/agent/status"');
    expect(src).not.toContain('"/api/agent/scorecards"');
    expect(src).not.toContain("scorecards");
    expect(src).toContain('app.get("/api/agent/health"');
    expect(src).toContain('app.get("/api/agent/news"');
    expect(src).toContain('app.get("/api/agent/results"');
    expect(src).toContain('app.post("/api/agent/query"');
  });

  it("storage.ts: the agent_scorecards table-drop is gone", () => {
    expect(read("server/storage.ts")).not.toContain("agent_scorecards");
  });

  it("routes.ts: stats, claims/stats, the articles base list, the three v1 redirects and the three follow-manage routes are gone; their neighbours stay", () => {
    // v1.4.185 B3: routes.ts is a thin orchestrator now — the dead routes
    // must still be absent from it, and the neighbours must still exist,
    // in the module each moved to (desk / misc / public).
    const src = read("server/routes.ts");
    expect(src).not.toContain('app.get("/api/stats"');
    expect(src).not.toContain('"/api/claims/stats"');
    expect(src).not.toContain('app.get("/api/articles",');
    expect(src).not.toContain('"/api/v1/news"');
    expect(src).not.toContain('"/api/v1/results"');
    expect(src).not.toContain('"/api/v1/fixtures"');
    expect(src).not.toContain('app.get("/api/follow/:email"');
    expect(src).not.toContain('app.delete("/api/follow/:email/:kind/:key"');
    expect(src).not.toContain('app.put("/api/follow/:email/prefs"');
    // Neighbours stay: token issuance, the slug article route, v1/stream,
    // the v1/live alias, POST /api/follow and the subscribe manage routes.
    expect(read("server/routes-desk.ts")).toContain('app.get("/api/articles/:slug"');
    expect(read("server/routes-misc.ts")).toContain('app.get("/api/v1/stream"');
    expect(read("server/routes-misc.ts")).toContain('app.get("/api/v1/live/:games"');
    const pub = read("server/routes-public.ts");
    expect(pub).toContain('app.post("/api/follow"');
    expect(pub).toContain('app.get("/api/subscribe/:email"');
    expect(pub).toContain("generateManageToken");
  });
});

// ---------- (D) Ahmedabad 2030 stays + footer link ----------

describe("v1.4.72 — Ahmedabad 2030 stays and gains a footer link", () => {
  it("the page, route and SEO entry stay", () => {
    expect(seoFor("/games/ahmedabad-2030").status).toBe(200);
    expect(sitemapEntries().map((e) => e.path)).toContain("/games/ahmedabad-2030");
    expect(CRAWL_NAV.map(([, p]) => p)).toContain("/games/ahmedabad-2030");
    expect(CRAWL_NAV).toHaveLength(24);
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/games/ahmedabad-2030"');
    expect(read("client/src/pages/games.tsx")).toContain("Ahmedabad2030");
  });

  it("the five LEGACY redirects targeting it stay untouched", () => {
    const map = new Map(LEGACY);
    for (const from of ["/cwg-2030", "/tickets", "/volunteers", "/venues", "/city"]) {
      expect(map.get(from)).toBe("/games/ahmedabad-2030");
    }
  });

  it("the footer links to Ahmedabad 2030", () => {
    const site = read("client/src/components/site.tsx");
    expect(site).toContain('<Link href="/games/ahmedabad-2030">Ahmedabad 2030</Link>');
    // The existing footer links are all still there.
    for (const href of ["/legacy", "/events", "/news", "/sporting-nation", "/fan-zone", "/privacy", "/contact", "/about/sources"]) {
      expect(site).toContain(`href="${href}"`);
    }
  });
});

// ---------- (B) dead API routes (HTTP-level: 404 on a throwaway DB) ----------

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "v1-4-72-test-"));
process.env.DATA_DIR = tmpDir;

let request: typeof import("supertest").default;
let app: import("express").Express;

beforeAll(async () => {
  const supertest = await import("supertest");
  request = supertest.default;
  const express = await import("express");
  const { createServer } = await import("node:http");
  const { registerRoutes } = await import("../../server/routes");
  app = express.default();
  app.use(express.default.json({ limit: "64kb" }));
  app.use(express.default.urlencoded({ extended: false, limit: "64kb" }));
  const server = createServer(app);
  await registerRoutes(server, app);
});

describe("v1.4.72 — removed API routes answer 404 over HTTP", () => {
  it("the removed events routes 404", async () => {
    for (const p of [
      "/api/events",
      "/api/events/summary",
      "/api/events/map",
      "/api/events/calendar",
      "/api/events/states",
      "/api/events/analytics",
    ]) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(404);
    }
    const sync = await request(app).post("/api/events/sync").send({});
    expect(sync.status).toBe(404);
  });

  it("the removed dynamic + provider routes 404", async () => {
    // v1.4.188 (D): /api/schedule is live again (new fixtures-backed
    // endpoint in server/routes-schedule.ts) — it is NOT in this list.
    for (const p of [
      "/api/games/active",
      "/api/watch/channels",
      "/api/hall-of-fame",
      "/api/calendar",
      "/api/hero/games",
      "/api/medals/paris-2024",
      "/api/providers/gdelt-headlines",
      "/api/providers/official-links",
    ]) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(404);
    }
  });

  it("/api/schedule is live again since v1.4.188 (D) — not a removed route", async () => {
    const res = await request(app).get("/api/schedule");
    expect(res.status).toBe(200);
  });

  it("the removed agent, misc and follow-manage routes 404", async () => {
    for (const p of [
      "/api/agent/status",
      "/api/agent/scorecards",
      "/api/agent/scorecards/123",
      "/api/claims/stats",
      "/api/stats",
      "/api/articles",
      "/api/v1/news",
      "/api/v1/results",
      "/api/v1/fixtures",
      "/api/follow/someone@example.com",
    ]) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(404);
    }
    expect((await request(app).post("/api/agent/scorecards/refresh").send({})).status).toBe(404);
    expect((await request(app).delete("/api/follow/someone@example.com/athlete/neeraj-chopra")).status).toBe(404);
    expect((await request(app).put("/api/follow/someone@example.com/prefs").send({ channels: ["email"] })).status).toBe(404);
  });

  it("the kept neighbours still answer (not 404)", async () => {
    for (const p of [
      "/api/events/directory",
      "/api/events/sync/status",
      "/api/providers/status",
      "/api/calendar/coming-up",
      "/api/medals/overview",
      "/api/agent/news",
      "/api/medals/history/olympics",
    ]) {
      const res = await request(app).get(p);
      expect(res.status, p).not.toBe(404);
    }
    // A seeded Desk article still resolves through the kept /:slug route.
    const art = await request(app).get("/api/articles/satwik-chirag-hong-kong-open-semi-final-2026");
    expect(art.status).toBe(200);
  });
});
