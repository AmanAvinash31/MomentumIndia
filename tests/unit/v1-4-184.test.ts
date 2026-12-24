/**
 * v1.4.184 — cross-cutting pins: PATCH_NOTES prepend, the token-only
 * premium layer, the Live tile/tab, the privacy route, the
 * Permissions-Policy fix, and the wiring of every 184 item.
 * (Item 8's skip is pinned here too: /polls, /stories, /guide and
 * /facilities are live routes, so they must not appear as LEGACY
 * sources in seo.ts.)
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.resolve(ROOT, p), "utf8");
const NOTES = () => read("PATCH_NOTES.md");

function section(src: string, startMarker: string, endMarker: string): string {
  const start = src.indexOf(startMarker);
  const end = src.indexOf(endMarker, start + 1);
  return src.slice(start, end);
}

describe("v1.4.184 — PATCH_NOTES stays cumulative", () => {
  it("prepends the v1.4.184 header and keeps the history", () => {
    const notes = NOTES();
    // v1.4.185 prepended its own header (previous cumulative-notes
    // test -> contains, new test -> startsWith): 184 is now the
    // second section, still present with its full history below.
    // v1.4.186 prepended its own header on top: 185 is now contains
    // too, and 186 startsWith (see v1-4-186.test.ts).
    expect(notes).toContain("# PATCH_NOTES — v1.4.185 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.184 (on v1.4.182)");
    expect(notes).toContain("# PATCH_NOTES — v1.4.181 (on v1.4.180)");
    expect(notes).toContain("## §184.1 What changed (files)");
    expect(notes).toContain("## §184.2 Tests");
    expect(notes).toContain("v1.4.183 needs no separate code");
  });
});

describe("v1.4.184 — premium layer is token-only", () => {
  it("mi-premium.css contains no raw hex colour anywhere", () => {
    const css = read("client/src/mi-premium.css");
    expect(css).not.toMatch(/#(?:[0-9a-fA-F]{3}){1,2}\b/);
    expect(css).toContain("--mi-premium-card");
  });

  it("main.tsx loads mi-premium.css after index.css (fonts first)", () => {
    const main = read("client/src/main.tsx");
    const fonts = main.indexOf('import "./fonts.css"');
    const index = main.indexOf('import "./index.css"');
    const premium = main.indexOf('import "./mi-premium.css"');
    expect(fonts).toBeGreaterThan(-1);
    expect(index).toBeGreaterThan(fonts);
    expect(premium).toBeGreaterThan(index);
  });

  it("premium.tsx exports all seven components", () => {
    const p = read("client/src/components/premium.tsx");
    for (const c of ["StatusTag", "Verified", "PremiumCard", "Stat", "PremiumSection", "EmptyState", "PremiumTabs"]) {
      expect(p).toContain(`export function ${c}`);
    }
  });
});

describe("v1.4.184 — Live tile and Live tab", () => {
  it("v1.4.197 removes LIVE_SUBS and the Live tile from the drawer; the four live routes stay", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain("LIVE_SUBS");
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain('"top8-live"');
    expect(mobile).not.toContain("liveOpen");
    expect(mobile).not.toContain("ExpandableTile");
    // The four live surfaces are still routes (reachable from the
    // desktop nav / in-page links); only the drawer tile is gone.
    const app = read("client/src/App.tsx");
    for (const r of ['path="/match-centre"', 'path="/schedule"', 'path="/watch"', 'path="/leagues"']) {
      expect(app).toContain(r);
    }
  });

  it("v1.4.197 removes the TOP_8 hrefs from the mobile nav (v1.4.203: tab-bar panel rows)", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain("TOP_8_DESTINATIONS");
    expect(mobile).not.toContain("Top Destinations");
    // The eight destinations keep their routes; the v1.4.203 tab-bar
    // menu panel keeps six of them (Legacy, Events, News, Vision2030,
    // Next Major, Fun) as its preview rows.
    expect(mobile).toContain('testid: "tabmenu-legacy"');
    expect(mobile).toContain('testid: "tabmenu-events"');
    expect(mobile).toContain('testid: "tabmenu-news"');
    expect(mobile).toContain('testid: "tabmenu-vision"');
    expect(mobile).toContain('testid: "tabmenu-next-major"');
    expect(mobile).toContain('testid: "tabmenu-fun"');
  });

  it("v1.4.196 replaces the Live tab with Match Centre (v1.4.204: panel secondary grid removed) without adding any live implication", () => {
    const mobile = read("client/src/components/tab-bar.tsx") + read("client/src/lib/tab-bar-203.ts");
    expect(mobile).not.toContain('data-testid="tab-live"');
    expect(mobile).not.toContain('data-testid="tab-results"');
    // v1.4.203 put Match Centre in the tab-bar panel's secondary
    // ("More") grid; v1.4.204 removed that grid at Aman's ask, so
    // the secondary entry is gone from the mobile nav entirely.
    expect(read("client/src/lib/tab-bar-203.ts")).not.toContain('{ key: "match-centre", label: "Match Centre", sub: "Results, fixtures & the Desk board", href: "/match-centre", testid: "tabmenu-match-centre" }');
    expect(mobile).not.toContain("SECONDARY_ITEMS");
    expect(mobile).toContain("data-testid={m.testid}");
    expect(mobile).toContain("data-testid={item.testid}");
    expect(mobile).not.toContain("animate-ping");
    expect(mobile).not.toContain("bg-emerald-500");
  });

  it("the desktop header/menu titles are unchanged", () => {
    // The menu lives in components/site.tsx (Header). Its current
    // titles are Legacy / Events / News / Vision 2030 / Next Major —
    // the "Games | Athletes | News | Explore" wording in older notes
    // is stale; pin what the header actually renders.
    const site = read("client/src/components/site.tsx");
    for (const t of ["nav-legacy", "nav-events", "nav-news", "nav-next-major"]) {
      expect(site).toContain(`data-testid="${t}"`);
    }
    expect(site).toContain(">Legacy</Link>");
    expect(site).toContain(">Events</Link>");
    // v1.4.194: News is a dropdown now — the summary keeps the "News"
    // title (with its chevron) and the /news link lives inside the
    // panel as "Latest news"; the plain >News</Link> form is gone.
    expect(site).toContain('data-testid="nav-news"');
    expect(site).toContain("News <span");
    expect(site).toContain('<Link href="/news" data-testid="nav-news-latest">Latest news');
    expect(site).toContain('<Link href="/match-centre" data-testid="nav-news-match-centre">Match Centre');
  });
});

describe("v1.4.184 — privacy, legal boundary, permissions policy", () => {
  it("ships privacy.txt with the site's own Last updated date, flagged unconfirmed", () => {
    const txt = read("client/public/privacy.txt");
    expect(txt).toContain("Last updated: 21 November 2026");
    // The note wraps across lines, so pin the two halves separately.
    expect(txt).toContain("has not been");
    expect(txt).toContain("real policy date");
  });

  it("serves /privacy.txt from the server and keeps the /privacy and /contact shells", () => {
    const seo = read("server/seo.ts");
    expect(seo).toContain('app.get("/privacy.txt"');
    expect(seo).toContain("privacy.txt");
    expect(seo).toContain('text/plain');
    const lib = read("client/src/lib/seo.ts");
    expect(lib).toContain('"/privacy": {');
    expect(lib).toContain('"/contact": {');
  });

  it("wraps the privacy, legal and contact routes in LegalBoundary", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain("import { LegalBoundary }");
    expect(app).toContain("<LegalBoundary><PrivacyPolicy /></LegalBoundary>");
    expect(app).toContain("<LegalBoundary><Contact /></LegalBoundary>");
    expect(app).toContain("<LegalBoundary><About /></LegalBoundary>");
    const lb = read("client/src/components/legal-boundary.tsx");
    expect(lb).toContain("data-testid=\"legal-boundary-fallback\"");
  });

  it("sets Permissions-Policy geolocation=() (not (self))", () => {
    const index = read("server/index.ts");
    expect(index).toContain("geolocation=()");
    expect(index).not.toContain("geolocation=(self)");
  });
});

describe("v1.4.184 — item 8 is skipped: no live route is redirected", () => {
  it("the LEGACY table has no /polls, /stories, /guide or /facilities source", () => {
    const seo = read("client/src/lib/seo.ts");
    const legacy = section(seo, "export const LEGACY", "];");
    // Sources are the FIRST element of each pair. /stories and
    // /facilities appear only as TARGETS ([/success-stories, /stories],
    // [/academies, /facilities]) — that is the pre-existing alias
    // direction and is not a redirect of the live page.
    for (const p of ['["/polls",', '["/stories",', '["/guide",', '["/facilities",']) {
      expect(legacy).not.toContain(p);
    }
  });

  it("all four are still live routes", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/polls"');
    expect(app).toContain('path="/stories"');
    expect(app).toContain('path="/guide"');
    expect(app).toContain('path="/facilities"');
  });
});

describe("v1.4.184 — the remaining wiring", () => {
  it("the fan-pick limiter is wired into POST /api/fan/pick with a 60-second prune", () => {
    const routes = read("server/routes-live.ts");
    expect(routes).toContain("fanPickLimiter.allow(");
    expect(routes).toContain("429");
    expect(routes).toContain("setInterval(() => fanPickLimiter.prune(), 60 * 1000)");
    expect(routes).toContain('import { createFanPickRateLimiter } from "./fan-pick-limiter"');
  });

  it("/api/fixtures annotates reported_only and changes no score", () => {
    const routes = read("server/routes-live.ts");
    expect(routes).toContain("reported_only: true");
  });

  it("the watch schedule shares freshnessLabel with the client", () => {
    const dyn = read("server/routes-dynamic.ts");
    expect(dyn).toContain('import { freshnessLabel } from "../client/src/lib/live-state"');
    expect(dyn).toContain("freshness: freshnessLabel(updatedAt)");
  });

  it("the Live Centre runs on the nine-state model", () => {
    const live = read("client/src/pages/live.tsx");
    expect(live).toContain("deriveFixtureState");
    expect(live).toContain("deriveBroadcastState");
    expect(live).toContain("<StatusTag");
    expect(live).toContain("Awaiting broadcaster confirmation");
    expect(live).toContain("feedFreshness");
    expect(live).toContain('testid="watch-status-tabs"');
    expect(live).toContain("PremiumTabs");
  });

  it("the medals drawer is gone with /medals; the news sources module is present", () => {
    // /medals removal: medals.tsx and its how-counted drawer were
    // deleted; nothing in App.tsx re-creates the drawer or route.
    expect(fs.existsSync(path.resolve(ROOT, "client/src/pages/medals.tsx"))).toBe(false);
    const app = read("client/src/App.tsx");
    expect(app).not.toContain('data-testid="how-counted-drawer"');
    expect(app).not.toContain('data-testid="button-how-counted"');
    expect(app).not.toContain("How 1,507 is counted");
    expect(app).not.toContain('path="/medals"');
    expect(app).toContain('path="/legacy"');
    const news = read("client/src/pages/news.tsx");
    expect(news).toContain('data-testid="article-sources"');
    expect(news).toContain("Sources and corrections");
    expect(news).toContain("<Verified />");
  });

  it("the fan model carries the demo_data flag and surfaces it", () => {
    const storage = read("server/storage.ts");
    expect(storage).toContain("demo_data: false");
    const api = read("client/src/components/fan-zone/fan-api.ts");
    expect(api).toContain("demo_data?: boolean");
    const board = read("client/src/components/fan-zone/fan-leaderboard.tsx");
    expect(board).toContain("Demo");
    const fan = read("client/src/pages/fan.tsx");
    expect(fan).toContain("demo_data?: boolean");
  });

  it("UnifiedSearch gains the athletes scope and the athletes page wires it", () => {
    const us = read("client/src/components/unified-search.tsx");
    expect(us).toContain('scope?: "all" | "athletes"');
    expect(us).toContain("scopedAthletes");
    expect(us).toContain('placeholder={scopedAthletes ? "Search athletes by name or sport…"');
    const athletes = read("client/src/pages/athletes.tsx");
    expect(athletes).toContain('data-testid="button-athlete-unified-search"');
    expect(athletes).toContain('scope="athletes"');
    // The local input stays: it live-filters the whole directory.
    expect(athletes).toContain('data-testid="input-athlete-search"');
  });

  it("the athlete profile hero puts a Verified label on the medal counts (§28)", () => {
    // The first rendered check found the Personal Best row pill was the
    // profile's only Verified label — the medal counts carried none.
    // One label, in the hero medal block next to the MedalTriplet; the
    // ID card and stats strip are not re-labelled (no repeat).
    const profile = read("client/src/components/athlete-profile.tsx");
    expect(profile).toContain('import { Verified } from "@/components/premium"');
    const start = profile.indexOf("<MedalTriplet g={m.G}");
    const end = profile.indexOf("career medals in this profile", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(profile.slice(start, end)).toContain("<Verified />");
  });
});
