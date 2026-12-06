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

describe("v1.4.90 sitemap — athlete lastmod is per-athlete", () => {
  it("athleteLastmod uses 31 Dec of the latest career year, capped at the build date", () => {
    const mk = (years: number[]) => ({
      slug: "test-athlete", name: "Test Athlete", sport: "Shooting", gender: "",
      games: [], career: years.map(y => ({ games: "Olympics", year: y, medal: null as const, event: "Test" })),
      honours: [], isTeam: false, featured: false, img: "",
    });
    expect(athleteLastmod(mk([2014, 2018]) as any, BUILD)).toBe("2018-12-31");
    expect(athleteLastmod(mk([1960]) as any, BUILD)).toBe("1960-12-31");
    // Latest result in the build year: 31 Dec would be in the future, so the build date caps it.
    expect(athleteLastmod(mk([2026]) as any, BUILD)).toBe(BUILD);
    expect(athleteLastmod(mk([2024, 2026]) as any, BUILD)).toBe(BUILD);
    // No career record: the build date.
    expect(athleteLastmod(mk([]) as any, BUILD)).toBe(BUILD);
  });

  it("athlete lastmods vary across the directory (not one shared date)", () => {
    const entries = sitemapEntries();
    const athleteMods = new Set(
      entries.filter(e => e.path.startsWith("/athletes/")).map(e => e.lastmod),
    );
    // 114 athletes' latest result is 2026 (build date); 24 have an older
    // latest result year, so at least two distinct athlete lastmods exist.
    expect(athleteMods.size).toBeGreaterThan(1);
    // No athlete lastmod is in the future relative to the build date.
    const buildIso = entries.find(e => e.path === "/")!.lastmod;
    for (const m of athleteMods) expect(m <= buildIso).toBe(true);
    // Some athlete lastmod is strictly older than the build date.
    expect([...athleteMods].some(m => m < buildIso)).toBe(true);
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
    // And every athlete page.
    expect(entries.filter(e => e.path.startsWith("/athletes/")).length).toBe(PEOPLE.length);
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
