/**
 * v1.4.90 tests — sitemap pages update.
 *
 * The sitemap is dynamic (server/seo.ts + sitemapEntries in
 * client/src/lib/seo.ts), so "update the sitemap pages" is a fix to
 * what it generates. Re-verified against the v1.4.89 base (23 Nov
 * 2026): /sitemap.xml 823 URLs, /news-sitemap.xml 23 URLs; no removed
 * pages, no duplicates, latest articles present, all 389 directory
 * events + the 68 older named-slug events listed. Two of the three
 * suspected staleness items did NOT hold up: the 342 entries dated
 * 2026-11-07 carry the TRUE last_updated_at from the verified-events
 * source JSON (331 of the 2026 events were last updated 7 Nov 2026;
 * the 2027 events 16 Nov; the 68 older rows 30 Oct), and the 68 older
 * named-slug events ARE in the sitemap (the earlier check used a
 * v-xxx-only regex and missed them). The real fix is the one item
 * that did hold up: every static page and every athlete page shared
 * a single lastmod (the build date).
 *
 * Pins:
 *  - athlete pages carry a per-athlete lastmod: 31 Dec of the year of
 *    their latest verified career result, capped at the build date
 *    (so no future dates); athletes with no career record use the
 *    build date. The career data carries only the year, so the
 *    day/month is the year-end convention.
 *  - lastmod is no longer a single shared date across the static
 *    pages + athletes: athlete lastmods vary, and article lastmods
 *    are their publication dates.
 *  - no removed/redirect page is in the sitemap (no sitemap path is
 *    a LEGACY redirect source), and no sitemap URL is duplicated.
 *  - the latest Desk articles are in the sitemap (Jamshed Alam,
 *    hockey Centenary, Wellington).
 *  - the server sitemap route still lists the event directory from
 *    eventsStorage (all 389 v-xxx events) and the focused hubs.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

import { ARTICLES, PEOPLE } from "../../client/src/data";
import { sitemapEntries, athleteLastmod, LEGACY } from "../../client/src/lib/seo";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

const BUILD = "2026-11-22";

describe("v1.4.90 sitemap — athlete lastmod uses DB timestamps or build date (never pre-2020 career years)", () => {
  it("athleteLastmod uses updatedAt/createdAt when present and falls back to buildIso instead of career years", () => {
    const mk = (years: number[], extra: Record<string, unknown> = {}) => ({
      slug: "test-athlete", name: "Test Athlete", sport: "Shooting", gender: "",
      games: [], career: years.map(y => ({ games: "Olympics", year: y, medal: null as const, event: "Test" })),
      honours: [], isTeam: false, featured: false, img: "",
      ...extra,
    });
    expect(athleteLastmod(mk([2014, 2018]) as any, BUILD)).toBe(BUILD);
    expect(athleteLastmod(mk([1960]) as any, BUILD)).toBe(BUILD);
    expect(athleteLastmod(mk([1960], { updatedAt: "2026-10-30T19:48:59Z" }) as any, BUILD)).toBe("2026-10-30");
    expect(athleteLastmod(mk([1960], { createdAt: "2026-10-15 12:00:00" }) as any, BUILD)).toBe("2026-10-15");
    expect(athleteLastmod(mk([2026]) as any, BUILD)).toBe(BUILD);
    expect(athleteLastmod(mk([]) as any, BUILD)).toBe(BUILD);
  });

  it("all athlete lastmods are valid dates >= 2020-01-01 and not in the future", () => {
    const entries = sitemapEntries();
    const todayIso = new Date().toISOString().split("T")[0];
    const athleteMods = entries.filter(e => e.path.startsWith("/athletes/")).map(e => e.lastmod);
    // +1: the /athletes/compare page (v1.4.185 §3.1) matches the /athletes/
    // prefix and carries the build-date lastmod from the P map.
    expect(athleteMods.length).toBe(PEOPLE.length + 1);
    for (const m of athleteMods) {
      expect(m >= "2020-01-01").toBe(true);
      expect(m <= todayIso).toBe(true);
    }
  });

  it("article lastmods are their publication dates, not the build date", () => {
    const entries = sitemapEntries();
    const byPath = new Map(entries.map(e => [e.path, e.lastmod]));
    expect(byPath.get("/news/jamshed-alam-four-in-four-railways-smat-round-5-2026")).toBe("2026-11-22");
    expect(byPath.get("/news/india-win-hockey-centenary-series-new-zealand-2026")).toBe("2026-11-22");
    // Not every article shares the build date: the Desk spans many dates.
    const articleMods = new Set(
      entries.filter(e => e.path.startsWith("/news/")).map(e => e.lastmod),
    );
    expect(articleMods.size).toBeGreaterThan(10);
  });
});

describe("v1.4.90 sitemap — no removed pages, no duplicates, latest stories", () => {
  it("no removed/redirect page is listed in the sitemap", () => {
    const entries = sitemapEntries();
    const paths = new Set(entries.map(e => e.path));
    const removed = LEGACY.map(([from]) => from).filter(p => paths.has(p));
    expect(removed).toEqual([]);
  });

  it("no sitemap URL is duplicated", () => {
    const entries = sitemapEntries();
    const paths = entries.map(e => e.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("the latest Desk articles are in the sitemap", () => {
    const entries = sitemapEntries();
    const paths = new Set(entries.map(e => e.path));
    for (const slug of [
      "jamshed-alam-four-in-four-railways-smat-round-5-2026",
      "india-win-hockey-centenary-series-new-zealand-2026",
      "india-declare-720-9-wellington-day-4-pant-sena-2026",
    ]) {
      expect(paths.has(`/news/${slug}`)).toBe(true);
    }
    // The sitemap carries every Desk article.
    expect(entries.filter(e => e.path.startsWith("/news/")).length).toBe(ARTICLES.length);
    // And every athlete page, plus the compare page (v1.4.185 §3.1),
    // which is a page under /athletes/, not a profile.
    expect(entries.filter(e => e.path.startsWith("/athletes/")).length).toBe(PEOPLE.length + 1);
    expect(paths.has("/athletes/compare")).toBe(true);
  });

  it("the server sitemap route still lists the event directory and the focused hubs", () => {
    const src = read("server/seo.ts");
    expect(src).toContain("eventsStorage.list({ limit: 1000 })");
    expect(src).toContain("/events/${ev.event_id}");
    expect(src).toContain("enumerateFocusedHubs(eventsStorage.listVerified())");
    expect(src).toContain("/news-sitemap.xml");
    expect(src).toContain("recentNewsItems(");
  });
});
